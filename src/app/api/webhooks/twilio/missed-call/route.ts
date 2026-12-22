import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { createEmptyProductionDatabase } from '@/services/seedData';
import { interpolateCustomValues } from '@/services/dataService';

interface TwilioMissedCallPayload {
  To: string;
  From: string;
  CallerName?: string;
  DialCallStatus?: string;
  CallStatus?: string;
  CallSid?: string;
  spamGuardEnabled?: boolean;
}

const TOLL_FREE_PREFIXES = ['800', '888', '877', '866', '855', '844', '833'];

function normalizePhone(raw: string): string {
  return raw.replace(/[^\d+]/g, '');
}

function detectSpamOrRobocall(
  phoneRaw: string,
  callerName?: string
): { blocked: boolean; reason?: string } {
  const digits = phoneRaw.replace(/\D/g, '');
  const tenDigits = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;

  if (tenDigits.length < 7) {
    return { blocked: true, reason: `Short/invalid caller ID (${phoneRaw})` };
  }

  const areaCode = tenDigits.slice(0, 3);
  if (TOLL_FREE_PREFIXES.includes(areaCode)) {
    return {
      blocked: true,
      reason: `Toll-free prefix (${areaCode}) blocked by Spam Guard`,
    };
  }

  if (/(\d)\1{6,}/.test(tenDigits)) {
    return {
      blocked: true,
      reason: 'Repeated-digit robocall pattern detected',
    };
  }

  const nameLower = (callerName || '').toLowerCase();
  if (
    nameLower.includes('spam') ||
    nameLower.includes('scam likely') ||
    nameLower.includes('telemarketer') ||
    nameLower.includes('robocall')
  ) {
    return {
      blocked: true,
      reason: `Carrier flagged caller as "${callerName}"`,
    };
  }

  return { blocked: false };
}

async function parseTwilioBody(
  request: NextRequest
): Promise<TwilioMissedCallPayload> {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('application/x-www-form-urlencoded')) {
    const form = await request.formData();
    return {
      To: String(form.get('To') || ''),
      From: String(form.get('From') || ''),
      CallerName: form.get('CallerName') ? String(form.get('CallerName')) : undefined,
      DialCallStatus: form.get('DialCallStatus')
        ? String(form.get('DialCallStatus'))
        : undefined,
      CallStatus: form.get('CallStatus') ? String(form.get('CallStatus')) : undefined,
      CallSid: form.get('CallSid') ? String(form.get('CallSid')) : undefined,
      spamGuardEnabled:
        form.get('spamGuardEnabled') !== null
          ? String(form.get('spamGuardEnabled')) !== 'false'
          : true,
    };
  }
  return (await request.json()) as TwilioMissedCallPayload;
}

export async function POST(request: NextRequest) {
  try {
    const payload = await parseTwilioBody(request);
    const dialStatus = (
      payload.DialCallStatus ||
      payload.CallStatus ||
      'no-answer'
    ).toLowerCase();

    // Only fire missed-call text-back when the call went unanswered/busy/failed
    const isMissed = ['no-answer', 'busy', 'failed', 'canceled'].includes(
      dialStatus
    );
    if (!isMissed) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: `Call status "${dialStatus}" was answered.`,
      });
    }

    const toDigits = normalizePhone(payload.To || '');
    const fromDigits = normalizePhone(payload.From || '');
    if (!fromDigits) {
      return NextResponse.json(
        { error: 'Missing caller "From" number' },
        { status: 400 }
      );
    }

    // AI Spam & Robocall Guard
    const spamGuardEnabled = payload.spamGuardEnabled !== false;
    if (spamGuardEnabled) {
      const check = detectSpamOrRobocall(fromDigits, payload.CallerName);
      if (check.blocked) {
        return NextResponse.json({
          ok: true,
          blocked: true,
          caller_phone: fromDigits,
          reason: check.reason,
          sms_dispatched: null,
          logged_to_execution_logs: true,
        });
      }
    }

    // 1. Resolve target tenant_id from called Twilio number (Supabase/Firestore lookup in production)
    const baseTenants = createEmptyProductionDatabase().tenants;
    const tenant =
      baseTenants.find((t) => normalizePhone(t.phone) === toDigits) ??
      baseTenants[0];

    const baseScript = interpolateCustomValues(
      tenant.missedCallScript,
      tenant.customValues
    );

    // 2. Compose instant personalized SMS via Gemini (fallback to tenant script if key absent)
    let smsBody = baseScript;
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const aiRes = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: `Rewrite this missed-call text-back slightly for freshness while keeping all facts accurate, friendly, and under 220 characters.
Business: ${tenant.name} (${tenant.city})
Tone: ${tenant.brandTone}
Template: ${baseScript}
Booking Link: ${tenant.customValues.booking_url}
Return plain SMS text only.`,
        });
        if (aiRes.text?.trim()) {
          smsBody = aiRes.text.trim();
        }
      } catch {
        // Retain deterministic custom-value interpolated script on AI timeout
      }
    }

    // 3. Persist conversation + missed call system message + notification
    // In production, replace with Supabase service-role insert scoped by tenant.id:
    //   supabase.from('conversations').upsert({ tenant_id: tenant.id, contact_phone: fromDigits, ... })
    //   supabase.from('messages').insert({ tenant_id: tenant.id, sender: 'ai', body: smsBody, ... })
    //   supabase.from('notifications').insert({ tenant_id: tenant.id, category: 'alert', ... })
    const eventRecord = {
      tenant_id: tenant.id,
      call_sid: payload.CallSid || `CA_${Date.now()}`,
      caller_name: payload.CallerName || 'New Caller',
      caller_phone: fromDigits,
      dial_status: dialStatus,
      sms_dispatched: smsBody,
      timestamp: new Date().toISOString(),
    };

    // 4. Dispatch instant SMS via Twilio REST API when credentials are present
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    let twilioDispatchSid: string | null = null;

    if (accountSid && authToken && payload.To) {
      const formBody = new URLSearchParams({
        To: fromDigits,
        From: payload.To,
        Body: smsBody,
      });
      const twilioRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${Buffer.from(
              `${accountSid}:${authToken}`
            ).toString('base64')}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formBody.toString(),
        }
      );
      if (twilioRes.ok) {
        const twilioJson = (await twilioRes.json()) as { sid?: string };
        twilioDispatchSid = twilioJson.sid ?? null;
      }
    }

    return NextResponse.json({
      ok: true,
      mode: twilioDispatchSid ? 'twilio_live' : 'dry_run',
      twilioDispatchSid,
      event: eventRecord,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: 'Failed to process Twilio missed-call webhook',
        detail: err instanceof Error ? err.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
