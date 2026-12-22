import { NextRequest, NextResponse } from 'next/server';
import { getValidAccessToken } from '@/lib/googleOAuth';

interface GoogleVoiceSyncBody {
  tenantId: string;
  googleVoiceNumber?: string;
}

interface ParsedVoiceAlert {
  fromPhone: string;
  contactName: string;
  kind: 'missed_call' | 'sms';
  body: string;
  timestamp: string;
}

function parseGoogleVoiceSubjectAndSnippet(
  subject: string,
  snippet: string
): ParsedVoiceAlert | null {
  const missedMatch = subject.match(
    /missed call from\s+([^<(]+?)(?:\s*\(([^)]+)\))?$/i
  );
  if (missedMatch) {
    const rawWho = missedMatch[1].trim();
    const rawPhone =
      missedMatch[2]?.trim() ||
      rawWho.match(/(\+?\d[\d\s\-()]{7,})/)?.[1] ||
      '';
    return {
      fromPhone: rawPhone,
      contactName: /\d{4}/.test(rawWho) ? rawPhone || 'Caller' : rawWho,
      kind: 'missed_call',
      body: snippet || 'Missed call logged from Google Voice.',
      timestamp: new Date().toISOString(),
    };
  }

  const smsMatch = subject.match(
    /new text message from\s+([^<(]+?)(?:\s*\(([^)]+)\))?$/i
  );
  if (smsMatch) {
    const rawWho = smsMatch[1].trim();
    const rawPhone =
      smsMatch[2]?.trim() ||
      rawWho.match(/(\+?\d[\d\s\-()]{7,})/)?.[1] ||
      '';
    return {
      fromPhone: rawPhone,
      contactName: /\d{4}/.test(rawWho) ? rawPhone || 'SMS Contact' : rawWho,
      kind: 'sms',
      body: snippet || '',
      timestamp: new Date().toISOString(),
    };
  }

  return null;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as GoogleVoiceSyncBody;
    const tenantId = body.tenantId || 'hq';
    const token = await getValidAccessToken(request, tenantId);

    if (!token) {
      return NextResponse.json(
        {
          error:
            'Google Workspace OAuth connection is required to sync voice-noreply@google.com alerts.',
        },
        { status: 401 }
      );
    }

    const listRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(
        'from:voice-noreply@google.com'
      )}&maxResults=10`,
      {
        headers: { Authorization: `Bearer ${token.accessToken}` },
      }
    );

    if (!listRes.ok) {
      return NextResponse.json(
        { error: 'Unable to query Gmail for Google Voice alerts.' },
        { status: 502 }
      );
    }

    const listJson = (await listRes.json()) as {
      messages?: { id: string }[];
    };
    const parsed: ParsedVoiceAlert[] = [];

    for (const item of listJson.messages || []) {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${item.id}?format=metadata&metadataHeaders=Subject`,
        {
          headers: { Authorization: `Bearer ${token.accessToken}` },
        }
      );
      if (!msgRes.ok) continue;
      const msgJson = (await msgRes.json()) as {
        snippet?: string;
        payload?: {
          headers?: { name?: string; value?: string }[];
        };
      };
      const subject =
        msgJson.payload?.headers?.find(
          (h) => h.name?.toLowerCase() === 'subject'
        )?.value || '';
      const alert = parseGoogleVoiceSubjectAndSnippet(
        subject,
        msgJson.snippet || ''
      );
      if (alert) parsed.push(alert);
    }

    return NextResponse.json({
      ok: true,
      mode: 'oauth',
      alerts: parsed,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to sync Google Voice alerts' },
      { status: 500 }
    );
  }
}
