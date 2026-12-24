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

    // Native custom-domain sending via Resend when RESEND_API_KEY is configured
    const resendApiKey = process.env.RESEND_API_KEY?.trim();
    const isCustomDomain =
      Boolean(requestedFrom) &&
      requestedFrom.includes('@') &&
      !requestedFrom.endsWith('@gmail.com') &&
      !requestedFrom.endsWith('@googlemail.com');
    const isPocketDeskDomain =
      requestedFrom.endsWith('@getpocketdesk.ca') ||
      requestedFrom.endsWith('.getpocketdesk.ca');

    let resendError: string | null = null;
    if (resendApiKey && isCustomDomain) {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `${fromName.replace(/[\r\n"]/g, '')} <${requestedFrom}>`,
          to: [body.to.trim()],
          reply_to: body.replyTo?.trim() || requestedFrom,
          subject: body.subject.replace(/[\r\n]/g, ' '),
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
      const errJson = (await resendRes.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      resendError =
        errJson.message ||
        errJson.error ||
        `Resend refused to send from ${requestedFrom} (HTTP ${resendRes.status}).`;

      // Never silently fall back to personal Gmail for @getpocketdesk.ca addresses
      if (isPocketDeskDomain) {
        return NextResponse.json(
          { error: resendError },
          { status: resendRes.status >= 400 && resendRes.status < 500 ? resendRes.status : 502 }
        );
      }
    }

    const token = await getValidAccessToken(request, tenantId);
    if (!token) {
      if (resendError) {
        return NextResponse.json({ error: resendError }, { status: 502 });
      }
      return NextResponse.json(
        {
          error:
            'Gmail is not connected via OAuth. Connect Google Workspace in Settings before sending emails.',
        },
        { status: 401 }
      );
    }

    const senderEmail = requestedFrom || token.email;
    const actualGmailFrom = token.email || senderEmail;
    const replyTo =
      body.replyTo?.trim() ||
      (requestedFrom && requestedFrom !== token.email?.toLowerCase()
        ? requestedFrom
        : undefined);

    const raw = buildRawMimeEmail({
      to: body.to.replace(/[\r\n]/g, '').trim(),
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
      fromEmail: actualGmailFrom,
      deliveryStatus: `Sent via Gmail (${actualGmailFrom})`,
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to send email' },
      { status: 500 }
    );
  }
}
