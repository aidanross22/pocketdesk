import { NextRequest, NextResponse } from 'next/server';
import { getValidAccessToken } from '@/lib/googleOAuth';

interface GmailSyncInboxBody {
  tenantId?: string;
  addresses?: string[];
  maxResults?: number;
}

interface ParsedInboundEmail {
  externalMessageId: string;
  toAddress: string;
  fromEmail: string;
  fromName?: string;
  subject: string;
  body: string;
  timestamp: string;
}

function parseAddress(raw: string): { email: string; name?: string } {
  const angleMatch = raw.match(/^([^<]*)<([^>]+)>$/);
  if (angleMatch) {
    const name = angleMatch[1].replace(/["']/g, '').trim();
    const email = angleMatch[2].trim().toLowerCase();
    return { email, name: name || undefined };
  }
  return { email: raw.trim().toLowerCase() };
}

function decodeBase64Url(data: string): string {
  try {
    const padded = data.replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(padded, 'base64').toString('utf-8');
  } catch {
    return '';
  }
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

function extractPlainBody(part?: GmailPart): string {
  if (!part) return '';
  if (part.mimeType === 'text/plain' && part.body?.data) {
    return decodeBase64Url(part.body.data).trim();
  }
  if (Array.isArray(part.parts)) {
    for (const child of part.parts) {
      const found = extractPlainBody(child);
      if (found) return found;
    }
  }
  if (part.mimeType === 'text/html' && part.body?.data) {
    return decodeBase64Url(part.body.data)
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/ {2,}/g, ' ')
      .trim();
  }
  return '';
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as GmailSyncInboxBody;
    const tenantId = body.tenantId || 'hq';
    const addresses = (body.addresses || [])
      .map((a) => a.trim().toLowerCase())
      .filter((a) => a.includes('@'));

    if (addresses.length === 0) {
      return NextResponse.json(
        { error: 'Add at least one active email address to sync.' },
        { status: 400 }
      );
    }

    const token = await getValidAccessToken(request, tenantId);
    if (!token) {
      return NextResponse.json(
        {
          error:
            'Connect your Gmail account via Google Workspace OAuth in Settings to automatically pull Support & Sales emails into your Inbox.',
        },
        { status: 401 }
      );
    }

    const query = `(${addresses.map((a) => `to:${a}`).join(' OR ')})`;
    const maxResults = Math.min(Math.max(body.maxResults || 15, 1), 30);

    const listRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(
        query
      )}&maxResults=${maxResults}`,
      {
        headers: { Authorization: `Bearer ${token.accessToken}` },
      }
    );

    if (!listRes.ok) {
      return NextResponse.json(
        { error: 'Unable to query Gmail for routed emails.' },
        { status: 502 }
      );
    }

    const listJson = (await listRes.json()) as {
      messages?: { id: string }[];
    };
    const emails: ParsedInboundEmail[] = [];

    for (const item of listJson.messages || []) {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${item.id}?format=full`,
        {
          headers: { Authorization: `Bearer ${token.accessToken}` },
        }
      );
      if (!msgRes.ok) continue;

      const msgJson = (await msgRes.json()) as {
        id: string;
        snippet?: string;
        internalDate?: string;
        payload?: GmailPart & {
          headers?: { name?: string; value?: string }[];
        };
      };

      const headers = msgJson.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())
          ?.value || '';

      const rawFrom = getHeader('From');
      const toHeader = [
        getHeader('To'),
        getHeader('Delivered-To'),
        getHeader('X-Original-To'),
        getHeader('Cc'),
      ]
        .filter(Boolean)
        .join(', ');
      const subject = getHeader('Subject') || '(No subject)';
      const parsedFrom = parseAddress(rawFrom);
      const plainBody =
        extractPlainBody(msgJson.payload) || msgJson.snippet || '';
      const isoDate = msgJson.internalDate
        ? new Date(Number(msgJson.internalDate)).toISOString()
        : new Date().toISOString();

      if (!parsedFrom.email || !toHeader) continue;

      emails.push({
        externalMessageId: `gmail_${msgJson.id}`,
        toAddress: toHeader,
        fromEmail: parsedFrom.email,
        fromName: parsedFrom.name,
        subject,
        body: plainBody,
        timestamp: isoDate,
      });
    }

    return NextResponse.json({
      ok: true,
      syncedAddresses: addresses,
      emails,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Gmail inbound email sync failed.',
      },
      { status: 500 }
    );
  }
}
