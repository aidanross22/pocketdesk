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
      prompt?: string;
      businessName?: string;
      vertical?: string;
      city?: string;
      services?: { name: string; priceRange: string }[];
    };

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ fallback: true, model: 'local-parser' });
    }

    const ai = new GoogleGenAI({ apiKey });
    const systemPrompt = `You are designing a visual automation workflow graph for Pocket Desk (local service business OS).
Business Context: ${JSON.stringify({
      businessName: body.businessName,
      vertical: body.vertical,
      city: body.city,
      services: body.services,
    })}
User Prompt: "${body.prompt || ''}"

Build a clean left-to-right node-and-edge workflow graph with neat non-overlapping canvas coordinates (x starting at 40 incrementing by ~270 per column, y around 180-240 for main spine, branching vertically to y=100 and y=300 for if_else outputs, and sticky notes placed around y=40 above key steps).

Allowed node types & categories:
- "trigger" (category: "triggers", config.triggerEvent: "missed_call" | "quote_submitted" | "appointment_booked" | "tag_added" | "manual")
- "ai_agent" (category: "core", config.promptOrMessage)
- "note" (category: "core", config.noteText)
- "end" (category: "core")
- "if_else" (category: "logic", config.branches: string[] e.g. ["Urgent", "Quote", "Else"])
- "wait" (category: "logic", config.waitAmount: number, config.waitUnit: "seconds"|"minutes"|"hours"|"days")
- "approval" (category: "logic", config.promptOrMessage)
- "send_sms" (category: "actions", config.promptOrMessage — may use {{business_name}}, {{booking_url}}, {{review_link}})
- "send_email" (category: "actions", config.subject, config.promptOrMessage)
- "assign_tag" (category: "actions", config.tagName)
- "create_task" (category: "actions", config.taskTitle)
- "webhook" (category: "actions", config.webhookUrl)

Rules:
- Never use corporate CRM jargon like pipeline, funnel, or MQL inside client-facing SMS/email copy.
- For edges originating from an "if_else" node, set edge.sourceBranch to the exact branch string from config.branches.
- Return ONLY valid JSON matching:
{
  "name": "string",
  "description": "string",
  "nodes": [
    {
      "id": "string",
      "type": "trigger|ai_agent|end|note|if_else|wait|approval|send_sms|send_email|assign_tag|create_task|webhook",
      "category": "triggers|core|logic|actions",
      "label": "string",
      "subtitle": "string",
      "x": number,
      "y": number,
      "config": {}
    }
  ],
  "edges": [
    { "id": "string", "sourceId": "string", "sourceBranch": "optional string", "targetId": "string" }
  ]
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: systemPrompt,
      config: { responseMimeType: 'application/json' },
    });

    return NextResponse.json({
      fallback: false,
      model: 'gemini-2.5-flash',
      data: JSON.parse(response.text || '{}'),
    });
  } catch {
    return NextResponse.json({ fallback: true, model: 'local-parser' });
  }
}
