import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { ZeroOnboardingConfig } from '@/types/pocketdesk';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { query?: string };
    const query = String(body.query || '').trim();
    if (!query) {
      return NextResponse.json({ error: 'Missing query' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ fallback: true });
    }

    const ai = new GoogleGenAI({ apiKey });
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

    const parsed = JSON.parse(response.text || '{}') as ZeroOnboardingConfig;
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
  } catch {
    return NextResponse.json({ fallback: true });
  }
}
