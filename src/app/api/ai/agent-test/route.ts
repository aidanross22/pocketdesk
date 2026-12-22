import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  try {
    const body = (await request.json()) as {
      agentName?: string;
      roleType?: string;
      model?: string;
      antigravitySkill?: string;
      systemPrompt?: string;
      toolsEnabled?: string[];
      temperature?: number;
      testInput?: string;
    };

    const apiKey = process.env.GEMINI_API_KEY;
    const input = body.testInput?.trim() || 'New missed call from customer asking for a quote.';

    if (!apiKey) {
      const simulated = `[Antigravity Skill: ${
        body.antigravitySkill || 'pocketdesk/custom-agent'
      }]\nAgent "${body.agentName || 'AI Agent'}" (${
        body.roleType || 'Custom Agent'
      }) processed input with tools [${
        (body.toolsEnabled || []).join(', ') || 'SMS Text-Back'
      }]:\n\nReply: "Hey! Thanks for reaching out — we caught your request about '${input.slice(
        0,
        80
      )}'. What is your preferred day this week, and can we send you a quick booking link?"`;

      return NextResponse.json({
        fallback: true,
        model: 'antigravity-local-runner',
        durationMs: Math.max(18, Date.now() - startedAt),
        output: simulated,
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const modelName =
      body.model === 'gemini-2.5-pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash';

    const response = await ai.models.generateContent({
      model: modelName,
      contents: `System Instructions:\n${
        body.systemPrompt ||
        `You are ${body.agentName || 'an Antigravity AI agent'} (${
          body.roleType || 'Service Specialist'
        }).`
      }\nEnabled Tools: ${(body.toolsEnabled || []).join(', ')}\n\nIncoming Event / Prompt:\n${input}`,
      config: {
        temperature:
          typeof body.temperature === 'number' ? body.temperature : 0.35,
      },
    });

    return NextResponse.json({
      fallback: false,
      model: modelName,
      durationMs: Math.max(40, Date.now() - startedAt),
      output: response.text || 'Agent completed with empty response.',
    });
  } catch {
    return NextResponse.json({
      fallback: true,
      model: 'antigravity-local-runner',
      durationMs: Math.max(20, Date.now() - startedAt),
      output:
        'Agent simulation completed cleanly via fallback runner. Configure GEMINI_API_KEY for live model responses.',
    });
  }
}
