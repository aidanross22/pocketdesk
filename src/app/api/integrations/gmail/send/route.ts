import { NextRequest, NextResponse } from 'next/server';
import { getValidAccessToken } from '@/lib/googleOAuth';

interface GmailSendBody {
  tenantId: string;
  to: string;
  fromEmail: string;
  fromName: string;
  replyTo?: string;
  subject: string;
  bodyText: string;
}

function buildRawMimeEmail(input: {
  to: string;
  fromEmail: string;
  fromName: string;
  replyTo?: string;
  subject: string;
  bodyText: string;
}): string {
  const safeFrom = input.fromName
    ? `${input.fromName.replace(/[\r\n"]/g, '')} <${input.fromEmail}>`
    : input.fromEmail;
  const lines = [
    `From: ${safeFrom}`,
    `To: ${input.to}`,
    ...(input.replyTo ? [`Reply-To: ${input.replyTo.replace(/[\r\n]/g, '')}`] : []),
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
    const requestedFrom = body.fromEmail?.trim().toLowerCase() || '';
    const fromName = body.fromName?.trim() || 'Pocket Desk';

    // Optional native custom-domain sending via Resend when RESEND_API_KEY is configured
    const resendApiKey = process.env.RESEND_API_KEY?.trim();
    if (
      resendApiKey &&
      requestedFrom &&
      requestedFrom.includes('@') &&
      !requestedFrom.endsWith('@gmail.com') &&
      !requestedFrom.endsWith('@googlemail.com')
    ) {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `${fromName.replace(/[\r\n"]/g, '')} <${requestedFrom}>`,
          to: [body.to],
          reply_to: body.replyTo?.trim() || requestedFrom,
          subject: body.subject,
          text: body.bodyText,
        }),
      });
      if (resendRes.ok) {
        const sent = (await resendRes.json().catch(() => ({}))) as {
          id?: string;
        };
        return NextResponse.json({
          ok: true,
          mode: 'resend',
          messageId: sent.id || `resend-${Date.now().toString(36)}`,
          fromEmail: requestedFrom,
          deliveryStatus: `Sent from ${requestedFrom}`,
        });
      }
      // Fall through to Gmail OAuth if Resend rejects the domain/key
    }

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

    const senderEmail = requestedFrom || token.email;
    const replyTo =
      body.replyTo?.trim() ||
      (requestedFrom && requestedFrom !== token.email?.toLowerCase()
        ? requestedFrom
        : undefined);

    const raw = buildRawMimeEmail({
      to: body.to,
      fromEmail: senderEmail,
      fromName,
      replyTo,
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
      deliveryStatus: `Sent via Gmail (${senderEmail})`,
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to send email via Gmail' },
      { status: 500 }
    );
  }
}
