import { NextResponse, after } from 'next/server';
import { z } from 'zod';
import db from '@/lib/db';
import Booking from '@/models/Booking';
import { BOOKING } from '@/lib/booking/config';
import { getFreeSlots } from '@/lib/booking/availability';
import { addToCalendar, announceBooking } from '@/lib/booking/confirm';
import { toPublicBooking } from '@/lib/booking/serialize';
import { manageUrl } from '@/lib/booking/token';
import { BOOKING_LIMITS as LIMITS, BOOKING_SERVICE_IDS, isBusinessEmail, isValidEmail } from '@/lib/booking/shared';
import { guardSubmission, limitByIp } from '@/lib/spam/guard';
import { quarantine } from '@/lib/spam/quarantine';
import { HONEYPOT_FIELD } from '@/lib/spam/shared';

function isTimeZone(value: string): boolean {
  try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; }
}

const bodySchema = z.object({
  service: z.enum(BOOKING_SERVICE_IDS),
  start: z.string().datetime(),
  name: z.string().trim().min(2).max(LIMITS.name),
  email: z.string().trim().toLowerCase().max(LIMITS.email).refine(isValidEmail).refine(isBusinessEmail),
  company: z.string().trim().min(1).max(LIMITS.company),
  phone: z.string().trim().max(LIMITS.phone).regex(/^[+\d\s().-]*$/).optional().default(''),
  message: z.string().trim().max(LIMITS.message).optional().default(''),
  timeZone: z.string().max(64).refine(isTimeZone),
  requestId: z.string().uuid(),
  // spam traps: a hidden field people never fill, and the time spent on the form
  [HONEYPOT_FIELD]: z.string().max(500).optional().catch('invalid'),
  elapsedMs: z.number().optional().catch(undefined),
});

export async function POST(request: Request) {
  const flooded = await limitByIp(request, 'booking');
  if (flooded) return flooded;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  const data = parsed.data;
  const origin = new URL(request.url).origin;
  const start = Date.parse(data.start);
  const now = Date.now();

  let booking: any;
  let guard: Awaited<ReturnType<typeof guardSubmission>> | undefined;
  const giveBack = async () => { if (guard && guard.action !== 'deny') await guard.refund(); };
  try {
    await db.connect();
    await Booking.init(); // the unique indexes must exist before the first insert

    // A retried submit (double click, flaky network) returns the booking it already created.
    const existing = await Booking.findOne({ requestId: data.requestId });
    if (existing) {
      return NextResponse.json({ booking: toPublicBooking(existing), manageUrl: manageUrl(origin, String(existing._id)) });
    }

    guard = await guardSubmission(request, {
      form: 'booking',
      scope: 'lead',
      email: data.email,
      content: {
        name: data.name, other: [data.company], message: data.message,
        honeypot: data[HONEYPOT_FIELD], elapsedMs: data.elapsedMs,
      },
    });
    if (guard.action === 'deny') return guard.response;

    // Never trust the client's slot: re-check it against the calendar right now.
    const { slots } = await getFreeSlots(now);
    if (!slots.includes(start)) {
      await giveBack(); // the visitor has to pick another time — that is not a second submission
      return NextResponse.json({ error: 'slot_taken' }, { status: 409 });
    }

    const upcoming = await Booking.exists({ email: data.email, active: true, startsAt: { $gt: new Date(now) } });
    if (upcoming) {
      return NextResponse.json({ error: 'already_booked' }, { status: 409 });
    }

    try {
      booking = await Booking.create({
        service: data.service,
        startsAt: new Date(start),
        endsAt: new Date(start + BOOKING.durationMinutes * 60_000),
        name: data.name,
        email: data.email,
        company: data.company,
        phone: data.phone,
        message: data.message,
        timeZone: data.timeZone,
        status: 'pending',
        requestId: data.requestId,
        held: guard.action === 'quarantine',
      });
    } catch (err: any) {
      if (err?.code !== 11000) throw err;
      await giveBack();
      // Lost a race: either this same request (requestId) or someone else took the slot.
      const same = await Booking.findOne({ requestId: data.requestId });
      if (same) return NextResponse.json({ booking: toPublicBooking(same), manageUrl: manageUrl(origin, String(same._id)) });
      return NextResponse.json({ error: 'slot_taken' }, { status: 409 });
    }
  } catch (err) {
    console.error('[booking] create failed:', err instanceof Error ? err.message : err);
    await giveBack();
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }

  const id = String(booking._id);
  const link = manageUrl(origin, id);

  if (guard.action === 'quarantine') {
    // Looks suspicious: the time stays reserved as an unconfirmed request, but nothing goes to the
    // calendar or by email until a person has released it.
    try {
      await quarantine('booking', guard, { bookingId: id });
    } catch (err) {
      console.error('[booking] quarantine failed:', err instanceof Error ? err.message : err);
      await Booking.deleteOne({ _id: booking._id }).catch(() => {});
      await giveBack();
      return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
    return NextResponse.json({ booking: toPublicBooking(booking), manageUrl: link }, { status: 201 });
  }

  try {
    await addToCalendar(booking, link);
  } catch (err) {
    console.error('[booking] calendar event failed:', err instanceof Error ? err.message : err);
    await Booking.deleteOne({ _id: booking._id }).catch(() => {}); // release the slot
    await giveBack();
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }

  // Emails and the optional AI summary must not delay the confirmation screen.
  after(() => announceBooking(booking, link));

  return NextResponse.json({ booking: toPublicBooking(booking), manageUrl: link }, { status: 201 });
}
