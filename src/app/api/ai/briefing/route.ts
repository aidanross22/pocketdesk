import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export async function POST(request: NextRequest) {
  try {
    const payload = (await request.json()) as Record<string, unknown>;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ fallback: true });
    }

    const ai = new GoogleGenAI({ apiKey });
    const prompt = `Analyze this Pocket Desk workspace snapshot and return ONLY valid JSON:
${JSON.stringify(payload)}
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
  } catch {
    return NextResponse.json({ fallback: true });
  }
}
