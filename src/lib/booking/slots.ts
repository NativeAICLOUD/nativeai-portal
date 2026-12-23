import { BOOKING } from './config';

export type Interval = { start: number; end: number };

const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function zonedParts(utcMs: number, timeZone: string) {
  let fmt = partsFormatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
    partsFormatters.set(timeZone, fmt);
  }
  const p: Record<string, number> = {};
  for (const part of fmt.formatToParts(utcMs)) if (part.type !== 'literal') p[part.type] = Number(part.value);
  return p as { year: number; month: number; day: number; hour: number; minute: number; second: number };
}

/** Offset of `timeZone` from UTC at the given instant, in ms (positive east of Greenwich). */
function tzOffsetMs(utcMs: number, timeZone: string): number {
  const p = zonedParts(utcMs, timeZone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(utcMs / 1000) * 1000;
}

/** Wall-clock time in `timeZone` → UTC instant (ms). Two passes so DST changes resolve correctly. */
export function zonedTimeToUtc(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const first = guess - tzOffsetMs(guess, timeZone);
  return guess - tzOffsetMs(first, timeZone);
}

/** Every bookable slot start (UTC ms) inside the booking horizon, before availability is applied. */
export function generateSlots(now: number): number[] {
  const { timeZone, durationMinutes, dayStartHour, dayEndHour, workDays, minNoticeHours, horizonDays } = BOOKING;
  const earliest = now + minNoticeHours * 3_600_000;
  const today = zonedParts(now, timeZone);
  const slots: number[] = [];

  for (let i = 0; i <= horizonDays; i++) {
    // Date.UTC normalises day overflow, giving the calendar date i days from today.
    const date = new Date(Date.UTC(today.year, today.month - 1, today.day + i));
    if (!(workDays as readonly number[]).includes(date.getUTCDay())) continue;
    for (let m = dayStartHour * 60; m + durationMinutes <= dayEndHour * 60; m += durationMinutes) {
      const start = zonedTimeToUtc(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), Math.floor(m / 60), m % 60, timeZone);
      if (start >= earliest) slots.push(start);
    }
  }
  return slots;
}

export function removeBusy(slots: number[], busy: Interval[]): number[] {
  const duration = BOOKING.durationMinutes * 60_000;
  return slots.filter((start) => !busy.some((b) => start < b.end && start + duration > b.start));
}
