import { NextRequest, NextResponse } from 'next/server';

interface NormalizedInboundEmail {
  tenantId: string;
  toAddress: string;
  fromEmail: string;
  fromName?: string;
  subject: string;
  body: string;
  externalMessageId?: string;
  timestamp: string;
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/ {2,}/g, ' ')
    .trim();
}

function extractSender(rawFrom: string): { email: string; name?: string } {
  const angleMatch = rawFrom.match(/^([^<]*)<([^>]+)>$/);
  if (angleMatch) {
    const name = angleMatch[1].replace(/["']/g, '').trim();
    const email = angleMatch[2].trim().toLowerCase();
    return { email, name: name || undefined };
  }
  return { email: rawFrom.trim().toLowerCase() };
}

async function parsePayload(
  request: NextRequest
): Promise<Record<string, unknown>> {
  const contentType = request.headers.get('content-type') || '';
  if (
    contentType.includes('application/x-www-form-urlencoded') ||
    contentType.includes('multipart/form-data')
  ) {
    const form = await request.formData();
    const out: Record<string, unknown> = {};
    for (const [key, value] of form.entries()) {
      if (typeof value === 'string') out[key] = value;
    }
    return out;
  }
  return (await request.json()) as Record<string, unknown>;
}

/**
 * Inbound email webhook endpoint for Cloudflare Email Workers, SendGrid,
 * Mailgun, Postmark, Resend, Zapier, or Make.
 *
 * Expected fields (flexible aliases supported):
 * - to / recipient / To
 * - from / sender / From
 * - subject / Subject
 * - text / body / html / TextBody / stripped-text
 * - tenantId (defaults to 'hq')
 */
export async function POST(request: NextRequest) {
  try {
    const configuredSecret = process.env.INBOUND_EMAIL_WEBHOOK_SECRET;
    if (configuredSecret) {
      const provided =
        request.headers.get('x-pocketdesk-webhook-secret') ||
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
      if (provided !== configuredSecret) {
        return NextResponse.json(
          { error: 'Invalid or missing webhook secret.' },
          { status: 401 }
        );
      }
    }

    const raw = await parsePayload(request);
    const str = (...keys: string[]): string => {
      for (const k of keys) {
        const val = raw[k];
        if (typeof val === 'string' && val.trim()) return val.trim();
        if (Array.isArray(val) && typeof val[0] === 'string' && val[0].trim()) {
          return val.filter((v): v is string => typeof v === 'string').join(', ');
        }
      }
      return '';
    };

    const toAddress = str('to', 'toAddress', 'recipient', 'To', 'ToFull');
    const rawFrom = str('from', 'fromEmail', 'sender', 'From');
    const subject = str('subject', 'Subject');
    const textBody = str('text', 'body', 'TextBody', 'stripped-text', 'plain');
    const htmlBody = str('html', 'HtmlBody', 'stripped-html');
    const body = textBody || (htmlBody ? stripHtmlTags(htmlBody) : '');
    const tenantId = str('tenantId', 'tenant_id') || 'hq';
    const messageId =
      str('messageId', 'externalMessageId', 'MessageID', 'message-id') || undefined;

    if (!toAddress || !rawFrom) {
      return NextResponse.json(
        {
          error: 'Both "to" and "from" email fields are required.',
        },
        { status: 400 }
      );
    }

    const sender = extractSender(rawFrom);
    const explicitFromName = str('fromName', 'senderName');
    const normalized: NormalizedInboundEmail = {
      tenantId,
      toAddress,
      fromEmail: sender.email,
      fromName: explicitFromName || sender.name,
      subject: subject || '(No subject)',
      body: body || '(Empty message)',
      externalMessageId: messageId,
      timestamp: str('timestamp', 'date', 'Date') || new Date().toISOString(),
    };

    return NextResponse.json({
      ok: true,
      received: true,
      routedTo: normalized.toAddress,
      email: normalized,
      note: 'Normalized successfully. Connect this endpoint to your Cloudflare Email Worker or forwarding provider, and enable Gmail Sync in the app Inbox for immediate cloud-synced ingestion.',
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Unable to parse inbound email webhook payload.',
      },
      { status: 400 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: '/api/webhooks/inbound-email',
    status: 'listening',
    accepts: ['application/json', 'application/x-www-form-urlencoded', 'multipart/form-data'],
    secretRequired: Boolean(process.env.INBOUND_EMAIL_WEBHOOK_SECRET),
  });
}
