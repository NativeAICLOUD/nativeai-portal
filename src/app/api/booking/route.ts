import { NextResponse, after } from 'next/server';
import { z } from 'zod';
import db from '@/lib/db';
import Booking from '@/models/Booking';
import { BOOKING, graphConfig } from '@/lib/booking/config';
import { getFreeSlots } from '@/lib/booking/availability';
import { createMeeting } from '@/lib/booking/graph';
import { escapeHtml, sendBookingEmails } from '@/lib/booking/emails';
import { summarizeProject } from '@/lib/booking/summary';
import { toEmailData, toPublicBooking } from '@/lib/booking/serialize';
import { manageUrl } from '@/lib/booking/token';
import { BOOKING_LIMITS as LIMITS, BOOKING_SERVICE_IDS, isBusinessEmail, isValidEmail, serviceLabel } from '@/lib/booking/shared';
import { clientIp, createRateLimiter } from '@/lib/rate-limit';

const rateLimited = createRateLimiter({ limit: 6, windowMs: 10 * 60_000 });

/** A person cannot read step 3 and fill it in faster than this. */
const MIN_FILL_MS = 2500;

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
  website: z.string().optional(),
  elapsedMs: z.number().optional(),
});

export async function POST(request: Request) {
  if (rateLimited(clientIp(request))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.website || (parsed.data.elapsedMs ?? 0) < MIN_FILL_MS) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  const data = parsed.data;
  const origin = new URL(request.url).origin;
  const start = Date.parse(data.start);
  const now = Date.now();

  let booking: any;
  try {
    await db.connect();
    await Booking.init(); // the unique indexes must exist before the first insert

    // A retried submit (double click, flaky network) returns the booking it already created.
    const existing = await Booking.findOne({ requestId: data.requestId });
    if (existing) {
      return NextResponse.json({ booking: toPublicBooking(existing), manageUrl: manageUrl(origin, String(existing._id)) });
    }

    // Never trust the client's slot: re-check it against the calendar right now.
    const { slots } = await getFreeSlots(now);
    if (!slots.includes(start)) {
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
      });
    } catch (err: any) {
      if (err?.code !== 11000) throw err;
      // Lost a race: either this same request (requestId) or someone else took the slot.
      const same = await Booking.findOne({ requestId: data.requestId });
      if (same) return NextResponse.json({ booking: toPublicBooking(same), manageUrl: manageUrl(origin, String(same._id)) });
      return NextResponse.json({ error: 'slot_taken' }, { status: 409 });
    }
  } catch (err) {
    console.error('[booking] create failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }

  const id = String(booking._id);
  const link = manageUrl(origin, id);

  if (graphConfig()) {
    try {
      const first = escapeHtml(data.name.split(/\s+/)[0]);
      const meeting = await createMeeting({
        transactionId: id,
        subject: `NativeCloud consultation — ${data.name} (${data.company})`,
        // This body is sent to the visitor in the invitation — no internal notes here.
        bodyHtml: `<p>Hi ${first},</p><p>This is your free 30-minute consultation with NativeCloud’s engineers on <b>${escapeHtml(serviceLabel(data.service))}</b>.</p><p>Need a different time? <a href="${link}">Reschedule or cancel</a>.</p>`,
        start,
        end: start + BOOKING.durationMinutes * 60_000,
        attendee: { name: data.name, email: data.email },
      });
      booking.status = 'confirmed';
      booking.graphEventId = meeting.id;
      booking.joinUrl = meeting.joinUrl;
      await booking.save();
    } catch (err) {
      console.error('[booking] calendar event failed:', err instanceof Error ? err.message : err);
      await Booking.deleteOne({ _id: booking._id }).catch(() => {}); // release the slot
      return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
  }

  // Emails and the optional AI summary must not delay the confirmation screen.
  after(async () => {
    const summary = await summarizeProject({ service: data.service, message: data.message });
    if (summary) await Booking.updateOne({ _id: booking._id }, { aiSummary: summary }).catch(() => {});
    await sendBookingEmails('booked', toEmailData(booking), link, summary);
  });

  return NextResponse.json({ booking: toPublicBooking(booking), manageUrl: link }, { status: 201 });
}
