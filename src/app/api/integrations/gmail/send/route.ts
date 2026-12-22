import { NextRequest, NextResponse } from 'next/server';
import { getValidAccessToken } from '@/lib/googleOAuth';

interface GmailSendBody {
  tenantId: string;
  to: string;
  fromEmail: string;
  fromName: string;
  subject: string;
  bodyText: string;
}

function buildRawMimeEmail(input: {
  to: string;
  fromEmail: string;
  fromName: string;
  subject: string;
  bodyText: string;
}): string {
  const safeFrom = input.fromName
    ? `${input.fromName.replace(/[\r\n"]/g, '')} <${input.fromEmail}>`
    : input.fromEmail;
  const lines = [
    `From: ${safeFrom}`,
    `To: ${input.to}`,
    `Subject: ${input.subject.replace(/[\r\n]/g, ' ')}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    input.bodyText,
  ];
  return Buffer.from(lines.join('\r\n'), 'utf-8').toString('base64url');
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as GmailSendBody;
    if (!body.to || !body.subject || !body.bodyText) {
      return NextResponse.json(
        { error: 'Missing required email fields (to, subject, bodyText)' },
        { status: 400 }
      );
    }

    const tenantId = body.tenantId || 'hq';
    const token = await getValidAccessToken(request, tenantId);
    if (!token) {
      return NextResponse.json(
        {
          error:
            'Gmail is not connected via OAuth. Connect Google Workspace in Settings before sending emails.',
        },
        { status: 401 }
      );
    }

    const senderEmail = token.email || body.fromEmail;
    const raw = buildRawMimeEmail({
      to: body.to,
      fromEmail: senderEmail,
      fromName: body.fromName || 'Pocket Desk',
      subject: body.subject,
      bodyText: body.bodyText,
    });

    const gmailRes = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw }),
      }
    );

    if (!gmailRes.ok) {
      return NextResponse.json(
        { error: 'Gmail API refused to send message.' },
        { status: 502 }
      );
    }

    const sent = (await gmailRes.json()) as { id?: string; threadId?: string };
    return NextResponse.json({
      ok: true,
      mode: 'oauth',
      messageId: sent.id || `gmail-${Date.now().toString(36)}`,
      fromEmail: senderEmail,
      deliveryStatus: 'Sent via Gmail',
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to send email via Gmail' },
      { status: 500 }
    );
  }
}
