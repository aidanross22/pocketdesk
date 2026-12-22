import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      mode?:
        | 'chat_draft'
        | 'email_draft'
        | 'review_reply'
        | 'reactivation_blast'
        | 'booking_confirmation_sms'
        | 'voice_action'
        | 'translate'
        | 'summarize_thread'
        | 'extract_facts'
        | 'rewrite_draft';
      payload?: Record<string, unknown>;
    };

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ fallback: true });
    }

    const ai = new GoogleGenAI({ apiKey });
    const mode = body.mode || 'chat_draft';
    const payload = body.payload || {};

    let prompt = '';
    if (mode === 'review_reply') {
      prompt = `Draft a warm, authentic owner reply to this Google review (under 220 chars). Context: ${JSON.stringify(
        payload
      )}. Return ONLY JSON: { "reply": "string" }`;
    } else if (mode === 'reactivation_blast') {
      prompt = `Write a high-converting seasonal win-back SMS (under 200 chars) for past service customers. Context: ${JSON.stringify(
        payload
      )}. Return ONLY JSON: { "sms": "string" }`;
    } else if (mode === 'booking_confirmation_sms') {
      prompt = `Write a friendly 1-sentence booking confirmation SMS. Context: ${JSON.stringify(
        payload
      )}. Return ONLY JSON: { "sms": "string" }`;
    } else if (mode === 'voice_action') {
      prompt = `You are a hands-free SMS assistant for a tradesperson driving between jobs ("Truck Mode"). Turn the spoken instruction into a ready-to-send SMS draft (under 220 chars) and identify ONE optional quick action if mentioned (like sending an estimate dollar amount or setting an ETA in minutes). Context: ${JSON.stringify(
        payload
      )}. Return ONLY JSON: { "draft": "string", "suggestedAction": { "type": "attach_estimate" | "set_eta" | "none", "label": "short button label", "value": number } }`;
    } else if (mode === 'translate') {
      prompt = `Translate the message cleanly into the targetLanguage (default English). Preserve tone, prices, times, and names. Context: ${JSON.stringify(
        payload
      )}. Return ONLY JSON: { "translatedText": "string", "originalLanguage": "string" }`;
    } else if (mode === 'summarize_thread') {
      prompt = `Analyze this local service business / SaaS outreach conversation and produce a crisp 1-2 sentence executive brief, detected sentiment, and highest-leverage next best action with an optional short SMS/email draft. Context: ${JSON.stringify(
        payload
      )}. Return ONLY JSON: { "summary": "string", "sentiment": "Warm" | "Urgent" | "Price Sensitive" | "Ready to Book" | "Cold", "nextBestActionLabel": "short 3-5 word label", "nextBestActionType": "prefill_followup" | "drop_deposit" | "offer_slot" | "send_portal" | "mark_booked", "suggestedDraft": "string under 220 chars" }`;
    } else if (mode === 'extract_facts') {
      prompt = `Extract up to 5 concrete, editable memory facts from this conversation (e.g. Service Needed, Vehicle/Property, Preferred Time, Address/Postal, Budget). Context: ${JSON.stringify(
        payload
      )}. Return ONLY JSON: { "facts": [ { "label": "string", "value": "string" } ] }`;
    } else if (mode === 'rewrite_draft') {
      prompt = `Rewrite the provided draft text using the requested tone ("shorter" | "friendlier" | "urgent" | "grammar"). Preserve prices, dates, links, and names. Keep SMS drafts concise. Context: ${JSON.stringify(
        payload
      )}. Return ONLY JSON: { "draft": "string" }`;
    } else if (mode === 'email_draft') {
      prompt = `Draft a crisp, polite email (2-3 short paragraphs + clear booking CTA, no fluff) and subject line for a local service business owner or Pocket Desk founder. Context: ${JSON.stringify(
        payload
      )}. Return ONLY JSON: { "subject": "string", "draft": "string" }`;
    } else {
      prompt = `Draft a natural, concise SMS reply (under 240 chars) from a local service business owner or Pocket Desk founder. Context: ${JSON.stringify(
        payload
      )}. Return ONLY JSON: { "draft": "string" }`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: { responseMimeType: 'application/json' },
    });

    return NextResponse.json({
      fallback: false,
      data: JSON.parse(response.text || '{}'),
    });
  } catch {
    return NextResponse.json({ fallback: true });
  }
}
