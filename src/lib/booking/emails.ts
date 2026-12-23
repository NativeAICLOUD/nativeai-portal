import { Resend } from 'resend';
import { Constants } from '@/Constants';
import { BOOKING } from './config';
import { serviceLabel } from './shared';

const FROM = 'NativeCloud <noreply@nativeai.cloud>';

export type BookingEmailData = {
  id: string;
  service: string;
  startsAt: Date;
  name: string;
  email: string;
  company: string;
  phone?: string;
  message?: string;
  timeZone: string;
  status: 'confirmed' | 'pending' | 'cancelled';
  joinUrl?: string | null;
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function formatWhen(date: Date, timeZone: string): string {
  const fmt = (tz: string) =>
    new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
    }).format(date);
  try { return fmt(timeZone); } catch { return fmt(BOOKING.timeZone); }
}

const row = (label: string, value: string) =>
  value
    ? `<tr>
         <td style="padding:10px 16px 10px 0;color:#6b7280;font-size:13px;white-space:nowrap;vertical-align:top;border-bottom:1px solid #eef0f3;">${label}</td>
         <td style="padding:10px 0;font-size:14px;color:#111;border-bottom:1px solid #eef0f3;">${value}</td>
       </tr>`
    : '';

const button = (href: string, label: string, primary = true) =>
  `<a href="${href}" style="display:inline-block;margin:0 8px 8px 0;padding:11px 22px;border-radius:100px;text-decoration:none;font-weight:600;font-size:14px;${
    primary ? 'background:#111;color:#fff;' : 'background:#fff;color:#111;border:1px solid #d0d7de;'
  }">${label}</a>`;

function shell(title: string, subtitle: string, inner: string): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"/></head>
<body style="margin:0;padding:0;background:#f4f6fb;font-family:Inter,-apple-system,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px;">
    <tr><td align="center">
      <table width="100%" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 2px 24px rgba(15,23,42,0.06);">
        <tr>
          <td style="padding:28px 32px 20px;border-bottom:1px solid #eef0f3;">
            <img src="https://nativeai.cloud/img/nativecloud-logo-email.png" alt="NativeCloud" width="132" style="display:block;margin:0 0 18px;border:0;" />
            <h1 style="margin:0;font-size:20px;font-weight:700;color:#111;">${title}</h1>
            <p style="margin:6px 0 0;font-size:13px;color:#2563EB;">${subtitle}</p>
          </td>
        </tr>
        ${inner}
        <tr>
          <td style="background:#f8fafc;padding:16px 32px;text-align:center;">
            <p style="margin:0;font-size:12px;color:#9ca3af;">© ${new Date().getFullYear()} NativeCloud · nativeai.cloud</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

type VisitorEmailKind = 'booked' | 'rescheduled' | 'cancelled';

function visitorEmail(kind: VisitorEmailKind, b: BookingEmailData, manageLink: string) {
  const first = escapeHtml(b.name.split(/\s+/)[0] || b.name);
  const when = escapeHtml(formatWhen(b.startsAt, b.timeZone));
  const pending = b.status === 'pending';

  const copy = {
    booked: pending
      ? { subject: 'We received your consultation request', title: 'Request received', intro: `Thanks ${first}. We have reserved the time below and will confirm it shortly with a Microsoft Teams invitation.` }
      : { subject: 'Your NativeCloud consultation is confirmed', title: 'Your consultation is confirmed', intro: `Thanks ${first}. Your call with our engineers is booked. A Microsoft Teams invitation has been sent to this address separately.` },
    rescheduled: { subject: 'Your NativeCloud consultation has been rescheduled', title: 'Your consultation has moved', intro: `Hi ${first}, your call has been moved to the new time below.${pending ? '' : ' Your Teams invitation has been updated.'}` },
    cancelled: { subject: 'Your NativeCloud consultation has been cancelled', title: 'Your consultation is cancelled', intro: `Hi ${first}, your call has been cancelled as requested. You can book a new time whenever it suits you.` },
  }[kind];

  const actions =
    kind === 'cancelled'
      ? button(`https://nativeai.cloud${Constants.PAGES.GET_IN_TOUCH}`, 'Book a new time')
      : `${b.joinUrl ? button(b.joinUrl, 'Join on Microsoft Teams') : ''}${button(manageLink, 'Reschedule or cancel', !b.joinUrl)}`;

  const html = shell(copy.title, '30-minute consultation · Microsoft Teams', `
        <tr>
          <td style="padding:24px 32px 8px;">
            <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#333;">${copy.intro}</p>
            <table width="100%" cellpadding="0" cellspacing="0">
              ${row(kind === 'cancelled' ? 'Was' : 'When', when)}
              ${row('Topic', escapeHtml(serviceLabel(b.service)))}
              ${row('Where', 'Microsoft Teams')}
            </table>
          </td>
        </tr>
        <tr><td style="padding:16px 32px 24px;">${actions}</td></tr>`);

  return { subject: copy.subject, html };
}

function teamEmail(kind: VisitorEmailKind, b: BookingEmailData, summary: string | null) {
  const when = escapeHtml(formatWhen(b.startsAt, BOOKING.timeZone));
  const verb = { booked: b.status === 'pending' ? 'requested' : 'booked', rescheduled: 'rescheduled', cancelled: 'cancelled' }[kind];
  const html = shell(`Consultation ${verb}`, 'Website booking', `
        <tr>
          <td style="padding:24px 32px 8px;">
            ${b.status === 'pending' && kind !== 'cancelled' ? '<p style="margin:0 0 16px;padding:12px 14px;background:#fff8e6;border-radius:8px;font-size:13px;line-height:1.5;color:#7a5200;">Microsoft 365 is not connected, so no calendar event or Teams invite was created. Please send the invitation manually.</p>' : ''}
            <table width="100%" cellpadding="0" cellspacing="0">
              ${row('When', when)}
              ${row('Topic', escapeHtml(serviceLabel(b.service)))}
              ${row('Name', escapeHtml(b.name))}
              ${row('Email', `<a href="mailto:${escapeHtml(b.email)}" style="color:#2563EB;text-decoration:none;">${escapeHtml(b.email)}</a>`)}
              ${row('Company', escapeHtml(b.company))}
              ${row('Phone', escapeHtml(b.phone || ''))}
              ${row('Visitor time zone', escapeHtml(b.timeZone))}
            </table>
          </td>
        </tr>
        ${summary ? `
        <tr>
          <td style="padding:8px 32px 0;">
            <div style="background:#eef3ff;border-left:3px solid #2563EB;border-radius:4px;padding:14px 16px;">
              <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#6b7280;">AI summary · internal, verify against the original</p>
              <p style="margin:0;font-size:14px;color:#333;line-height:1.65;">${escapeHtml(summary).replace(/\n/g, '<br>')}</p>
            </div>
          </td>
        </tr>` : ''}
        ${b.message ? `
        <tr>
          <td style="padding:12px 32px 0;">
            <div style="background:#f8fafc;border-left:3px solid #d0d7de;border-radius:4px;padding:14px 16px;">
              <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#6b7280;">Project description</p>
              <p style="margin:0;font-size:14px;color:#333;line-height:1.65;">${escapeHtml(b.message).replace(/\n/g, '<br>')}</p>
            </div>
          </td>
        </tr>` : ''}
        <tr><td style="padding:20px 32px 24px;">${button(`mailto:${escapeHtml(b.email)}`, `Reply to ${escapeHtml(b.name)}`)}</td></tr>`);

  return { subject: `Consultation ${verb} — ${b.name} (${b.company})`, html };
}

/** Sends the visitor confirmation and the internal notification. Failures are logged, never thrown. */
export async function sendBookingEmails(
  kind: VisitorEmailKind,
  booking: BookingEmailData,
  manageLink: string,
  summary: string | null = null,
): Promise<void> {
  if (!process.env.RESEND_API_KEY) {
    console.error('[booking] RESEND_API_KEY missing — booking emails not sent');
    return;
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  const visitor = visitorEmail(kind, booking, manageLink);
  const team = teamEmail(kind, booking, summary);
  const results = await Promise.allSettled([
    resend.emails.send({ from: FROM, to: [booking.email], replyTo: Constants.MAIL, ...visitor }),
    resend.emails.send({ from: FROM, to: [process.env.BOOKING_NOTIFY_EMAIL || Constants.MAIL], replyTo: booking.email, ...team }),
  ]);
  for (const r of results) {
    const error = r.status === 'rejected' ? r.reason : r.value.error;
    if (error) console.error('[booking] email failed:', error instanceof Error ? error.message : error);
  }
}
