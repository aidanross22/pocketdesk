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
      mode?: 'full_site' | 'rewrite_section';
      businessName?: string;
      vertical?: string;
      city?: string;
      brandTone?: string;
      services?: { name: string; priceRange: string }[];
      primaryGoal?: string;
      businessNotes?: string;
      sectionTitle?: string;
      sectionType?: string;
      currentBadge?: string;
      currentHeadline?: string;
      currentSubheadline?: string;
      instruction?: string;
    };

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ fallback: true, model: 'local-template' });
    }

    const ai = new GoogleGenAI({ apiKey });

    if (body.mode === 'rewrite_section') {
      const prompt = `You are rewriting a single section of a local service business website.
Business: ${body.businessName || 'Local Service Pro'} (${body.vertical || 'trades'} in ${body.city || 'Local Area'})
Section Title: ${body.sectionTitle || 'Section'} (type: ${body.sectionType || 'custom'})
Current Copy: ${JSON.stringify({
        badge: body.currentBadge || '',
        headline: body.currentHeadline || '',
        subheadline: body.currentSubheadline || '',
      })}
User Instruction: ${body.instruction || 'Make it clearer, higher-converting, and specific to local customers.'}

Rules:
- Strictly use service-business terms (never say pipeline, funnel, MQL, or lead).
- Return ONLY valid JSON matching:
{
  "badge": "string",
  "headline": "string",
  "subheadline": "string",
  "bullets": ["string", "string", "string"]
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
    }

    const prompt = `You are generating a high-converting website for a local service business that currently does not have a website.
Use Google Search grounding if helpful to verify local trade context, neighborhood cues, and service norms for "${body.businessName || ''}" in "${body.city || ''}".
Business Context: ${JSON.stringify({
      businessName: body.businessName,
      vertical: body.vertical,
      city: body.city,
      brandTone: body.brandTone,
      services: body.services,
      primaryGoal: body.primaryGoal,
      businessNotes: body.businessNotes,
    })}

Rules:
- Strictly use service-business terms (never say pipeline, funnel, MQL, or lead).
- Make copy specific to the business's trade, city, services, and notes.
- Keep hero headline punchy (7-12 words), subheadline clear (18-30 words).

Return ONLY valid JSON matching this exact schema:
{
  "heroBadge": "string (e.g. Serving Calgary · Fast Mobile Dispatch)",
  "headline": "string",
  "subheadline": "string",
  "primaryCtaLabel": "string (e.g. Get Instant Estimate)",
  "secondaryCtaLabel": "string (e.g. Book Open Slot)",
  "serviceAreaText": "string",
  "guaranteeBadge": "string",
  "highlights": [
    { "id": "hl-1", "title": "string", "detail": "string" },
    { "id": "hl-2", "title": "string", "detail": "string" },
    { "id": "hl-3", "title": "string", "detail": "string" }
  ],
  "processSteps": [
    { "id": "step-1", "stepNumber": "01", "title": "string", "description": "string" },
    { "id": "step-2", "stepNumber": "02", "title": "string", "description": "string" },
    { "id": "step-3", "stepNumber": "03", "title": "string", "description": "string" }
  ],
  "faqs": [
    { "id": "faq-1", "question": "string", "answer": "string" },
    { "id": "faq-2", "question": "string", "answer": "string" },
    { "id": "faq-3", "question": "string", "answer": "string" }
  ],
  "seoTitle": "string",
  "seoDescription": "string"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: 'application/json',
      },
    });

    return NextResponse.json({
      fallback: false,
      model: 'gemini-2.5-flash',
      data: JSON.parse(response.text || '{}'),
    });
  } catch {
    return NextResponse.json({ fallback: true, model: 'local-template' });
  }
}
