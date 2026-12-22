import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { ZeroOnboardingConfig } from '@/types/pocketdesk';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action: string;
      payload: Record<string, unknown>;
    };

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ fallback: true });
    }

    const ai = new GoogleGenAI({ apiKey });

    if (body.action === 'zero_onboarding') {
      const query = String(body.payload.query || '').trim();
      const prompt = `You are configuring "Pocket Desk" — a missed-call rescue and booking OS for local service businesses.
Research the business "${query}" using Google Search grounding and return ONLY valid JSON matching this exact schema:
{
  "businessName": "string",
  "vertical": "detailing" | "cleaning" | "plumbing" | "landscaping" | "trades",
  "city": "string",
  "phone": "string",
  "brandTone": "string",
  "topServices": [
    { "name": "string", "priceRange": "string", "defaultPrice": number, "durationMins": number }
  ],
  "customMissedCallScript": "string (friendly, under 220 chars, trade-native)",
  "sampleJobRequests": [
    { "contactName": "string", "contactPhone": "string", "service": "string", "estimatedValue": number, "inboundMessage": "string" }
  ]
}
Include 3 realistic topServices and 2 realistic sampleJobRequests. Never use corporate CRM words like pipeline, funnel, or MQL.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: 'application/json',
        },
      });

      const text = response.text || '';
      const parsed = JSON.parse(text) as ZeroOnboardingConfig;
      const chunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const groundedSources = chunks
        .map((c) => c.web)
        .filter((w): w is { uri?: string; title?: string } => Boolean(w?.uri))
        .slice(0, 3)
        .map((w) => ({
          title: w.title || 'Verified Local Listing',
          url: w.uri || '',
        }));

      return NextResponse.json({
        fallback: false,
        data: { ...parsed, groundedSources },
      });
    }

    if (body.action === 'daily_briefing') {
      const prompt = `Analyze this Pocket Desk workspace snapshot and return ONLY valid JSON:
${JSON.stringify(body.payload)}
Schema:
{
  "summary": "2 concise sentences summarizing priorities today using service-business terms (never say pipeline, funnel, MQL, or lead).",
  "actions": [
    {
      "id": "string",
      "title": "short imperative action title",
      "detail": "specific 1-line reason",
      "ctaLabel": "Open Chat" | "View Booking" | "Send Reminder" | "Enter Account",
      "targetView": "inbox" | "calendar" | "jobs_reviews",
      "targetId": "optional conversation id",
      "urgency": "high" | "medium" | "low"
    }
  ]
}
Return exactly 3 actions.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });

      return NextResponse.json({
        fallback: false,
        data: JSON.parse(response.text || '{}'),
      });
    }

    if (body.action === 'chat_draft') {
      const prompt = `Draft a natural, concise SMS reply (under 240 chars) from a local service business owner or Pocket Desk founder.
Context: ${JSON.stringify(body.payload)}
Return ONLY JSON: { "draft": "string" }`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      return NextResponse.json({
        fallback: false,
        data: JSON.parse(response.text || '{}'),
      });
    }

    if (body.action === 'value_proof') {
      const prompt = `Write a crisp 2-sentence ROI proof summary for a local service business owner showing how Pocket Desk paid for itself this month. Context: ${JSON.stringify(
        body.payload
      )}. Return ONLY JSON: { "summary": "string" }`;
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      return NextResponse.json({
        fallback: false,
        data: JSON.parse(response.text || '{}'),
      });
    }

    if (body.action === 'case_study') {
      const prompt = `Turn these real client Pocket Desk results into anonymized marketing assets. Context: ${JSON.stringify(
        body.payload
      )}. Never mention the real business name. Return ONLY JSON:
{ "socialPost": "string", "outreachHook": "string", "adAngle": "string" }`;
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      return NextResponse.json({
        fallback: false,
        data: JSON.parse(response.text || '{}'),
      });
    }

    if (body.action === 'review_reply') {
      const prompt = `Draft a warm, authentic owner reply to this Google review (under 220 chars). Context: ${JSON.stringify(
        body.payload
      )}. Return ONLY JSON: { "reply": "string" }`;
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      return NextResponse.json({
        fallback: false,
        data: JSON.parse(response.text || '{}'),
      });
    }

    if (body.action === 'reactivation_blast') {
      const prompt = `Write a high-converting seasonal win-back SMS (under 200 chars) for past service customers. Context: ${JSON.stringify(
        body.payload
      )}. Return ONLY JSON: { "sms": "string" }`;
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      return NextResponse.json({
        fallback: false,
        data: JSON.parse(response.text || '{}'),
      });
    }

    if (body.action === 'booking_confirmation_sms') {
      const prompt = `Write a friendly 1-sentence booking confirmation SMS. Context: ${JSON.stringify(
        body.payload
      )}. Return ONLY JSON: { "sms": "string" }`;
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      return NextResponse.json({
        fallback: false,
        data: JSON.parse(response.text || '{}'),
      });
    }

    if (body.action === 'generate_landing_page') {
      const prompt = `Generate crisp local service website copy (zero corporate jargon: never say pipeline, funnel, MQL, or lead) for: ${JSON.stringify(
        body.payload
      )}. Return ONLY JSON matching: { "heroBadge": "string", "headline": "string", "subheadline": "string", "primaryCtaLabel": "string", "secondaryCtaLabel": "string", "serviceAreaText": "string", "guaranteeBadge": "string", "highlights": [{ "id": "string", "title": "string", "detail": "string" }], "processSteps": [{ "id": "string", "stepNumber": "string", "title": "string", "description": "string" }], "faqs": [{ "id": "string", "question": "string", "answer": "string" }], "seoTitle": "string", "seoDescription": "string" }`;
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      return NextResponse.json({
        fallback: false,
        data: JSON.parse(response.text || '{}'),
      });
    }

    return NextResponse.json({ fallback: true });
  } catch {
    return NextResponse.json({ fallback: true });
  }
}
