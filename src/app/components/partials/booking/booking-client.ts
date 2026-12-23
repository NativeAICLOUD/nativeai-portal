import { serviceLabel, type FunnelEvent, type PublicBooking } from '@/lib/booking/shared';

/* Client-side helpers for the booking wizard: styles, date formatting, calendar export, funnel pings. */

// GitHub-style fields — the same treatment as the site's reference form.
const fieldBase =
  'w-full rounded-lg bg-white px-3.5 py-2.5 text-sm text-[#1f2328] outline-none placeholder:text-[#6e7781] shadow-[inset_0_1px_2px_rgba(31,35,40,0.04)] transition-all duration-150';
export const fieldCls = (error?: boolean) =>
  error
    ? `${fieldBase} border border-[#cf222e] focus:border-[#cf222e] focus:ring-2 focus:ring-[#cf222e]`
    : `${fieldBase} border border-[#d0d7de] hover:border-[#8c959f] focus:border-[#0969da] focus:ring-2 focus:ring-[#0969da]`;
export const labelCls = 'text-[13px] font-semibold text-[#1f2328]';
export const optionalCls = 'text-[12px] font-normal text-[#6e7781]';
export const errorCls = 'text-[12px] font-medium text-[#cf222e]';

export const primaryBtnCls =
  'group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#111] px-6 text-sm font-medium text-white transition-all duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-40';
export const secondaryBtnCls =
  'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#d0d7de] bg-white px-5 text-sm font-medium text-[#1f2328] transition-colors duration-150 hover:border-[#8c959f] hover:bg-[#f6f8fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-40';
export const linkBtnCls =
  'inline-flex items-center gap-1.5 rounded text-[13px] font-medium text-[#57606a] transition-colors hover:text-[#1f2328] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da]';

/* ── Dates ── */

export function detectTimeZone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}

export function listTimeZones(current: string): string[] {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
  const all = intl.supportedValuesOf?.('timeZone') ?? [];
  return all.includes(current) ? all : [current, ...all];
}

/** YYYY-MM-DD of an instant as seen in `timeZone`. */
export function dateKey(date: Date | string | number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(date));
}

/** Clock time in the visitor's own locale, so 12h/24h follows their device. */
export function formatTime(date: Date | string, timeZone: string): string {
  return new Intl.DateTimeFormat(undefined, { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(date));
}

export function formatDay(date: Date | string, timeZone: string, style: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone, weekday: style, day: 'numeric', month: style, ...(style === 'long' ? { year: 'numeric' } : {}),
  }).format(new Date(date));
}

export function timeZoneLabel(timeZone: string, at: Date | string = new Date()): string {
  try {
    const offset = new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'shortOffset' })
      .formatToParts(new Date(at)).find((p) => p.type === 'timeZoneName')?.value;
    return `${timeZone.replace(/_/g, ' ')}${offset ? ` (${offset})` : ''}`;
  } catch {
    return timeZone;
  }
}

/* ── Add to calendar ── */

const compact = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

function eventText(booking: PublicBooking) {
  return {
    title: `NativeCloud consultation: ${serviceLabel(booking.service)}`,
    details: booking.joinUrl
      ? `30-minute consultation with NativeCloud's engineers.\nJoin on Microsoft Teams: ${booking.joinUrl}`
      : "30-minute consultation with NativeCloud's engineers. The Microsoft Teams link is in your invitation email.",
    location: 'Microsoft Teams',
  };
}

export function googleCalendarUrl(booking: PublicBooking): string {
  const { title, details, location } = eventText(booking);
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${compact(booking.start)}/${compact(booking.end)}`, details, location });
  return `https://calendar.google.com/calendar/render?${q}`;
}

export function outlookCalendarUrl(booking: PublicBooking): string {
  const { title, details, location } = eventText(booking);
  const q = new URLSearchParams({ path: '/calendar/action/compose', rru: 'addevent', subject: title, startdt: booking.start, enddt: booking.end, body: details, location });
  return `https://outlook.office.com/calendar/0/deeplink/compose?${q}`;
}

export function downloadIcs(booking: PublicBooking): void {
  const { title, details, location } = eventText(booking);
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NativeCloud//Consultation//EN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${booking.id}@nativeai.cloud`,
    `DTSTAMP:${compact(new Date().toISOString())}`,
    `DTSTART:${compact(booking.start)}`,
    `DTEND:${compact(booking.end)}`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(details)}`,
    `LOCATION:${esc(location)}`,
    ...(booking.joinUrl ? [`URL:${booking.joinUrl}`] : []),
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'nativecloud-consultation.ics';
  a.click();
  URL.revokeObjectURL(url);
}

/* ── Funnel ── */

/** Anonymous funnel ping: an event name and a step number, nothing else. */
export function track(event: FunnelEvent, step = 0): void {
  try {
    const body = JSON.stringify({ event, step });
    if (!navigator.sendBeacon?.('/api/booking/track', body)) {
      void fetch('/api/booking/track', { method: 'POST', body, keepalive: true }).catch(() => {});
    }
  } catch { /* tracking must never break the page */ }
}
