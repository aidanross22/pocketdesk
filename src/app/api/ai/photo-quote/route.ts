import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

interface PhotoQuoteBody {
  imageBase64?: string;
  mimeType?: string;
  notes?: string;
  businessName?: string;
  vertical?: string;
  services?: { name: string; priceRange?: string; defaultPrice?: number }[];
}

function buildFallbackQuote(body: PhotoQuoteBody) {
  const firstSvc = body.services?.[0];
  const secondSvc = body.services?.[1];
  const basePrice = firstSvc?.defaultPrice || 240;
  const lowEstimate = Math.max(75, Math.round(basePrice * 0.9));
  const highEstimate = Math.round(
    (secondSvc?.defaultPrice || basePrice * 1.45) * 1.05
  );
  const business = body.businessName || 'our team';
  const noteText = body.notes?.trim()
    ? ` (${body.notes.trim().slice(0, 80)})`
    : '';

  return {
    detectedScope: `Standard ${body.vertical || 'on-site'} service scope from submitted photo${noteText}`,
    suggestedTier: secondSvc ? 'Better' : 'Good',
    lowEstimate,
    highEstimate: Math.max(highEstimate, lowEstimate + 60),
    clarifyingQuestions: [
      'Are there any hard-to-reach areas or heavy buildup not visible in the photo?',
      'When would you ideally like our crew to come out?',
    ],
    draftSms: `Thanks for sending the photo to ${business}! Based on what we see, ballpark pricing is $${lowEstimate}–$${Math.max(
      highEstimate,
      lowEstimate + 60
    )}. Want us to send the official quote link with Good/Better/Best options?`,
    isFallback: true,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as PhotoQuoteBody;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey || !body.imageBase64) {
      return NextResponse.json({
        fallback: true,
        data: buildFallbackQuote(body),
      });
    }

    // Strip data URL prefix if provided
    const rawBase64 = body.imageBase64.includes(',')
      ? body.imageBase64.split(',')[1]
      : body.imageBase64;
    const mimeType =
      body.mimeType ||
      (body.imageBase64.startsWith('data:image/png')
        ? 'image/png'
        : body.imageBase64.startsWith('data:image/webp')
        ? 'image/webp'
        : 'image/jpeg');

    const ai = new GoogleGenAI({ apiKey });
    const catalogText = (body.services || [])
      .map(
        (s) =>
          `- ${s.name} (${s.priceRange || `$${s.defaultPrice ?? 200}`})`
      )
      .join('\n');

    const prompt = `You are a seasoned estimator for "${body.businessName || 'a local service business'}" (${body.vertical || 'trades'}).
Inspect the attached customer job photo and match it to the service catalog below.
Catalog:
${catalogText || '- Standard Service Package ($180 - $350)'}
Customer notes: ${body.notes || 'None'}

Return ONLY valid JSON matching:
{
  "detectedScope": "short plain-English summary of visible condition/scope",
  "suggestedTier": "Good" | "Better" | "Best",
  "lowEstimate": number,
  "highEstimate": number,
  "clarifyingQuestions": ["string", "string"],
  "draftSms": "friendly SMS ballpark reply under 240 chars"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { data: rawBase64, mimeType } },
            { text: prompt },
          ],
        },
      ],
      config: { responseMimeType: 'application/json' },
    });

    const parsed = JSON.parse(response.text || '{}') as {
      detectedScope?: string;
      suggestedTier?: string;
      lowEstimate?: number;
      highEstimate?: number;
      clarifyingQuestions?: string[];
      draftSms?: string;
    };

    if (!parsed.detectedScope || !parsed.lowEstimate) {
      return NextResponse.json({
        fallback: true,
        data: buildFallbackQuote(body),
      });
    }

    return NextResponse.json({
      fallback: false,
      data: {
        detectedScope: parsed.detectedScope,
        suggestedTier: parsed.suggestedTier || 'Better',
        lowEstimate: Math.max(0, Math.round(Number(parsed.lowEstimate))),
        highEstimate: Math.max(
          Math.round(Number(parsed.lowEstimate)) + 20,
          Math.round(Number(parsed.highEstimate || parsed.lowEstimate * 1.35))
        ),
        clarifyingQuestions: Array.isArray(parsed.clarifyingQuestions)
          ? parsed.clarifyingQuestions.slice(0, 3)
          : [],
        draftSms: parsed.draftSms || buildFallbackQuote(body).draftSms,
        isFallback: false,
      },
    });
  } catch {
    return NextResponse.json({
      fallback: true,
      data: buildFallbackQuote({}),
    });
  }
}
