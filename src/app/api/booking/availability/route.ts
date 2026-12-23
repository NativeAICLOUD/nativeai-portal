import { NextResponse } from 'next/server';
import { BOOKING } from '@/lib/booking/config';
import { getFreeSlots } from '@/lib/booking/availability';
import type { AvailabilityResponse } from '@/lib/booking/shared';
import { clientIp, createRateLimiter } from '@/lib/rate-limit';

const rateLimited = createRateLimiter({ limit: 30, windowMs: 60_000 });

export async function GET(request: Request) {
  if (rateLimited(clientIp(request))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  try {
    const { mode, slots } = await getFreeSlots(Date.now());
    const body: AvailabilityResponse = {
      mode,
      timeZone: BOOKING.timeZone,
      durationMinutes: BOOKING.durationMinutes,
      slots: slots.map((s) => new Date(s).toISOString()),
    };
    return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[booking] availability failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }
}
