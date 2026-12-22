import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      mode?: 'case_study' | 'value_proof';
      payload?: Record<string, unknown>;
    };
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ fallback: true });
    }

    const ai = new GoogleGenAI({ apiKey });
    const mode = body.mode || 'case_study';
    const payload = body.payload || {};

    const prompt =
      mode === 'value_proof'
        ? `Write a crisp 2-sentence ROI proof summary for a local service business owner showing how Pocket Desk paid for itself this month. Context: ${JSON.stringify(
            payload
          )}. Return ONLY JSON: { "summary": "string" }`
        : `Turn these real client Pocket Desk results into anonymized marketing assets. Context: ${JSON.stringify(
            payload
          )}. Never mention the real business name. Return ONLY JSON: { "socialPost": "string", "outreachHook": "string", "adAngle": "string" }`;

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
