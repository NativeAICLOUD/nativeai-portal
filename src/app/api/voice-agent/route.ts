import { NextResponse } from 'next/server';
import { generateText } from 'ai';
import { z } from 'zod';
import { denyBots, limitByIp } from '@/lib/spam/guard';
import { VOICE_AGENT_LIMITS as L, VOICE_AGENT_MODEL, VOICE_AGENT_SYSTEM } from '@/lib/voice-agent';

const bodySchema = z.object({
  message: z.string().trim().min(1).max(L.messageChars),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(1000) }))
    .max(L.historyTurns * 2)
    .optional(),
});

export async function POST(request: Request) {
  const limited = await limitByIp(request, 'voice', { limit: L.requestsPerWindow, windowMs: L.windowMs });
  if (limited) return limited;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  const bot = await denyBots(request, 'voice');
  if (bot) return bot;

  const { message, history = [] } = parsed.data;

  try {
    const { text } = await generateText({
      model: VOICE_AGENT_MODEL,
      system: VOICE_AGENT_SYSTEM,
      messages: [...history.slice(-L.historyTurns * 2), { role: 'user', content: message }],
      maxOutputTokens: L.maxOutputTokens,
      timeout: L.timeoutMs,
    });
    return NextResponse.json({ reply: text.trim() });
  } catch (err) {
    // Missing AI_GATEWAY_API_KEY locally, gateway outage or timeout — the client falls back gracefully.
    console.error('[voice-agent] generation failed:', err);
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }
}
