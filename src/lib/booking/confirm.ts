import Booking from '@/models/Booking';
import { BOOKING, graphConfig } from './config';
import { escapeHtml, sendBookingEmails } from './emails';
import { createMeeting } from './graph';
import { toEmailData } from './serialize';
import { serviceLabel } from './shared';
import { summarizeProject } from './summary';

/** Creates the calendar event and Teams meeting and confirms the booking. No-op in "request" mode. */
export async function addToCalendar(booking: any, link: string): Promise<void> {
  if (!graphConfig()) return;
  const first = escapeHtml(booking.name.split(/\s+/)[0]);
  const start = booking.startsAt.getTime();
  const meeting = await createMeeting({
    transactionId: String(booking._id),
    subject: `NativeCloud consultation — ${booking.name} (${booking.company})`,
    // This body is sent to the visitor in the invitation — no internal notes here.
    bodyHtml: `<p>Hi ${first},</p><p>This is your free 30-minute consultation with NativeCloud’s engineers on <b>${escapeHtml(serviceLabel(booking.service))}</b>.</p><p>Need a different time? <a href="${link}">Reschedule or cancel</a>.</p>`,
    start,
    end: start + BOOKING.durationMinutes * 60_000,
    attendee: { name: booking.name, email: booking.email },
  });
  booking.status = 'confirmed';
  booking.graphEventId = meeting.id;
  booking.joinUrl = meeting.joinUrl;
  await booking.save();
}

/** Emails the visitor and the team, with the optional AI summary for the team. */
export async function announceBooking(booking: any, link: string): Promise<void> {
  const summary = await summarizeProject({ service: booking.service, message: booking.message });
  if (summary) await Booking.updateOne({ _id: booking._id }, { aiSummary: summary }).catch(() => {});
  await sendBookingEmails('booked', toEmailData(booking), link, summary);
}
