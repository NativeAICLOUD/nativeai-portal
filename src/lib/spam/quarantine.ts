import db from '@/lib/db';
import { withTimeout } from '@/lib/rate-limit';
import Booking from '@/models/Booking';
import QuarantinedSubmission from '@/models/QuarantinedSubmission';
import { addToCalendar, announceBooking } from '@/lib/booking/confirm';
import { manageUrl } from '@/lib/booking/token';
import { sendApplicationEmails, type Application, type Cv } from '@/lib/careers/email';
import { sendContactEmail, type ContactSubmission } from '@/lib/contact/email';
import { report, type Passed } from './guard';

type Payloads = { contact: ContactSubmission; careers: Application; booking: { bookingId: string } };
export type QuarantinedForm = keyof Payloads;

/** Holds a submission for review. Throws when it cannot be stored, so the visitor is told instead of losing it. */
export async function quarantine<F extends QuarantinedForm>(
  form: F, { score, reasons }: Passed, payload: Payloads[F], attachment: Cv | null = null,
): Promise<void> {
  await withTimeout((async () => {
    await db.connect();
    await QuarantinedSubmission.create({ form, score, reasons, payload, ...(attachment ? { attachment } : {}) });
  })(), 10_000);
}

/** A release that died half-way (function timeout) can be picked up again after this. */
const STALE_RELEASE_MS = 5 * 60_000;

export type ReviewResult = 'done' | 'not_found' | 'booking_expired';

/** Not spam: process it exactly as if it had passed. The claim is atomic, so two clicks send one email. */
export async function release(id: string, origin: string): Promise<ReviewResult> {
  await db.connect();
  const item = await QuarantinedSubmission.findOneAndUpdate(
    { _id: id, $or: [{ status: 'pending' }, { status: 'releasing', updatedAt: { $lt: new Date(Date.now() - STALE_RELEASE_MS) } }] },
    { status: 'releasing' },
    { new: true },
  );
  if (!item) return 'not_found';

  try {
    if (item.form === 'contact') {
      await sendContactEmail(item.payload);
    } else if (item.form === 'careers') {
      const file = item.attachment;
      await sendApplicationEmails(item.payload, file?.content ? { filename: file.filename, content: Buffer.from(file.content) } : null);
    } else {
      const booking = await Booking.findById(item.payload.bookingId);
      if (!booking?.active || booking.startsAt.getTime() <= Date.now()) {
        await QuarantinedSubmission.updateOne({ _id: id }, { status: 'pending' });
        return 'booking_expired';
      }
      const link = manageUrl(origin, String(booking._id));
      if (!booking.graphEventId) await addToCalendar(booking, link);
      booking.held = false;
      await booking.save();
      await announceBooking(booking, link);
    }
  } catch (err) {
    await QuarantinedSubmission.updateOne({ _id: id }, { status: 'pending' }).catch(() => {});
    throw err;
  }

  await QuarantinedSubmission.deleteOne({ _id: id });
  report(item.form, 'released', { score: item.score });
  return 'done';
}

/** Spam: delete it, and free the time it was holding if it was a booking. */
export async function discard(id: string): Promise<ReviewResult> {
  await db.connect();
  const item = await QuarantinedSubmission.findOneAndDelete({ _id: id, status: 'pending' });
  if (!item) return 'not_found';
  if (item.form === 'booking') {
    await Booking.updateOne({ _id: item.payload.bookingId, held: true }, { status: 'cancelled', active: false });
  }
  report(item.form, 'discarded', { score: item.score });
  return 'done';
}
