import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export async function GET() {
  return NextResponse.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    model: 'gemini-2.5-flash',
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      topic?: string;
      platforms?: string[];
      tone?: string;
      goal?: string;
      brandName?: string;
      city?: string;
      isHQ?: boolean;
      proofStats?: {
        gainedRevenue?: number;
        missedCallsCaught?: number;
        vertical?: string;
      };
    };

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ fallback: true, model: 'local-fallback' });
    }

    const ai = new GoogleGenAI({ apiKey });
    const prompt = `You are a sharp social media strategist for ${
      body.brandName || 'Pocket Desk'
    }${body.city ? ` in ${body.city}` : ''}.
${
  body.isHQ
    ? 'Pocket Desk helps local service businesses (mobile detailing, cleaning, plumbing, landscaping, and trades) catch missed calls, quote fast, and book jobs automatically without bloated CRM software.'
    : 'Write trade-native local service business social content focused on craftsmanship, fast replies, booked jobs, and 5-star reviews. Never use corporate CRM jargon like pipelines, funnels, or MQLs.'
}

Context:
- Topic / Prompt: "${body.topic || 'How missed calls turn into booked jobs'}"
- Target Platforms: ${(body.platforms || ['instagram']).join(', ')}
- Tone / Angle: ${body.tone || 'Direct & Authentic'}
- Primary Goal: ${body.goal || 'Book Walkthroughs / Job Requests'}
${
  body.proofStats
    ? `- Optional Client Proof (anonymized): ${JSON.stringify(body.proofStats)}`
    : ''
}

Return ONLY valid JSON:
{
  "title": "short 3-6 word internal post title",
  "caption": "ready-to-publish social post with strong opening hook and line breaks (keep under 260 chars if X is targeted)",
  "hashtags": ["#tag1", "#tag2", "#tag3", "#tag4"],
  "shotIdea": "1-2 sentence visual/reel/photo direction to pair with this post",
  "bestPostingWindow": "e.g. Thu 11:30 AM local",
  "ctaLabel": "short CTA e.g. Book 10-Min Walkthrough"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: { responseMimeType: 'application/json' },
    });

    return NextResponse.json({
      fallback: false,
      model: 'gemini-2.5-flash',
      data: JSON.parse(response.text || '{}'),
    });
  } catch {
    return NextResponse.json({ fallback: true, model: 'local-fallback' });
  }
}
