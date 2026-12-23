import { NextResponse } from 'next/server';
import { z } from 'zod';
import db from '@/lib/db';
import BookingFunnelStat from '@/models/BookingFunnelStat';
import { FUNNEL_EVENTS } from '@/lib/booking/shared';
import { clientIp, createRateLimiter } from '@/lib/rate-limit';

/*
 * Booking-funnel counters. Only an event name and a step number are accepted and they
 * are added to a per-day total — nothing about the visitor is stored (the IP is used
 * in memory for rate limiting only).
 */

const rateLimited = createRateLimiter({ limit: 40, windowMs: 60_000 });

const bodySchema = z.object({
  event: z.enum(FUNNEL_EVENTS),
  step: z.number().int().min(0).max(4).optional().default(0),
});

export async function POST(request: Request) {
  if (rateLimited(clientIp(request))) return new NextResponse(null, { status: 429 });

  // sendBeacon posts text/plain, so parse the body by hand
  const parsed = bodySchema.safeParse(await request.text().then(JSON.parse).catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });

  try {
    await db.connect();
    await BookingFunnelStat.updateOne(
      { day: new Date().toISOString().slice(0, 10), event: parsed.data.event, step: parsed.data.step },
      { $inc: { count: 1 } },
      { upsert: true },
    );
  } catch (err) {
    console.error('[booking] funnel tracking failed:', err instanceof Error ? err.message : err);
  }
  return new NextResponse(null, { status: 204 });
}
