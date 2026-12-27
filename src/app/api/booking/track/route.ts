import { NextResponse } from 'next/server';
import { z } from 'zod';
import db from '@/lib/db';
import BookingFunnelStat from '@/models/BookingFunnelStat';
import { FUNNEL_EVENTS } from '@/lib/booking/shared';
import { limitByIp } from '@/lib/spam/guard';

/*
 * Booking-funnel counters. Only an event name and a step number are accepted and they
 * are added to a per-day total. The IP is used for rate limiting only, as a keyed hash that
 * expires after a minute. BotID cannot cover this route: the browser posts it with sendBeacon.
 */

const LIMIT = { limit: 40, windowMs: 60_000 };

const bodySchema = z.object({
  event: z.enum(FUNNEL_EVENTS),
  step: z.number().int().min(0).max(4).optional().default(0),
});

export async function POST(request: Request) {
  const limited = await limitByIp(request, 'booking_track', LIMIT);
  if (limited) return limited;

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
