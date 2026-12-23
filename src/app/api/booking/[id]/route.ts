import { NextResponse, after } from 'next/server';
import mongoose from 'mongoose';
import { z } from 'zod';
import db from '@/lib/db';
import Booking from '@/models/Booking';
import { BOOKING } from '@/lib/booking/config';
import { getFreeSlots } from '@/lib/booking/availability';
import { cancelMeeting, moveMeeting } from '@/lib/booking/graph';
import { sendBookingEmails } from '@/lib/booking/emails';
import { toEmailData, toPublicBooking } from '@/lib/booking/serialize';
import { manageUrl, verifyManageToken } from '@/lib/booking/token';
import { clientIp, createRateLimiter } from '@/lib/rate-limit';

type Ctx = { params: Promise<{ id: string }> };

const rateLimited = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

const notFound = () => NextResponse.json({ error: 'not_found' }, { status: 404 });
const unavailable = (label: string, err: unknown) => {
  console.error(`[booking] ${label} failed:`, err instanceof Error ? err.message : err);
  return NextResponse.json({ error: 'unavailable' }, { status: 503 });
};

/** Loads the booking only if the manage token matches; a wrong id and a wrong token look the same. */
async function authorize(request: Request, ctx: Ctx): Promise<{ booking: any } | { response: NextResponse }> {
  if (rateLimited(clientIp(request))) {
    return { response: NextResponse.json({ error: 'rate_limited' }, { status: 429 }) };
  }
  const { id } = await ctx.params;
  const token = new URL(request.url).searchParams.get('t');
  if (!mongoose.isValidObjectId(id) || !verifyManageToken(id, token)) return { response: notFound() };
  await db.connect();
  const booking = await Booking.findById(id);
  return booking ? { booking } : { response: notFound() };
}

const isChangeable = (booking: any) => booking.active && booking.startsAt.getTime() > Date.now();

export async function GET(request: Request, ctx: Ctx) {
  try {
    const auth = await authorize(request, ctx);
    if ('response' in auth) return auth.response;
    return NextResponse.json({ booking: toPublicBooking(auth.booking) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return unavailable('lookup', err);
  }
}

/** Reschedule to a new slot. */
export async function PATCH(request: Request, ctx: Ctx) {
  const parsed = z.object({ start: z.string().datetime() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const start = Date.parse(parsed.data.start);
  const end = start + BOOKING.durationMinutes * 60_000;

  try {
    const auth = await authorize(request, ctx);
    if ('response' in auth) return auth.response;
    const { booking } = auth;
    if (!isChangeable(booking)) return NextResponse.json({ error: 'not_changeable' }, { status: 409 });

    const { slots } = await getFreeSlots(Date.now(), { excludeBookingId: String(booking._id) });
    if (!slots.includes(start)) return NextResponse.json({ error: 'slot_taken' }, { status: 409 });

    const previous = { startsAt: booking.startsAt, endsAt: booking.endsAt };
    booking.startsAt = new Date(start);
    booking.endsAt = new Date(end);
    try {
      await booking.save(); // the unique slot index rejects a concurrent booking of the same time
    } catch (err: any) {
      if (err?.code === 11000) return NextResponse.json({ error: 'slot_taken' }, { status: 409 });
      throw err;
    }

    if (booking.graphEventId) {
      try {
        await moveMeeting(booking.graphEventId, start, end);
      } catch (err) {
        await Booking.updateOne({ _id: booking._id }, previous).catch(() => {}); // keep DB and calendar in step
        throw err;
      }
    }

    after(() => sendBookingEmails('rescheduled', toEmailData(booking), manageUrl(new URL(request.url).origin, String(booking._id))));
    return NextResponse.json({ booking: toPublicBooking(booking) });
  } catch (err) {
    return unavailable('reschedule', err);
  }
}

/** Cancel the booking and free its slot. */
export async function DELETE(request: Request, ctx: Ctx) {
  try {
    const auth = await authorize(request, ctx);
    if ('response' in auth) return auth.response;
    const { booking } = auth;
    if (booking.status === 'cancelled') return NextResponse.json({ booking: toPublicBooking(booking) });
    if (!isChangeable(booking)) return NextResponse.json({ error: 'not_changeable' }, { status: 409 });

    if (booking.graphEventId) await cancelMeeting(booking.graphEventId, 'Cancelled by the attendee via nativeai.cloud.');
    booking.status = 'cancelled';
    booking.active = false;
    await booking.save();

    after(() => sendBookingEmails('cancelled', toEmailData(booking), manageUrl(new URL(request.url).origin, String(booking._id))));
    return NextResponse.json({ booking: toPublicBooking(booking) });
  } catch (err) {
    return unavailable('cancel', err);
  }
}
