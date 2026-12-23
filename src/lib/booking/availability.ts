import db from '@/lib/db';
import Booking from '@/models/Booking';
import { BOOKING, graphConfig } from './config';
import { getBusyIntervals } from './graph';
import { generateSlots, removeBusy, type Interval } from './slots';

/**
 * Free slot starts (UTC ms): working-hours grid minus our own active bookings and,
 * when Microsoft Graph is connected, minus everything busy on the organizer's calendar.
 * Throws if the database or Graph cannot be reached — callers must not offer unverified slots.
 */
export async function getFreeSlots(
  now: number,
  opts: { excludeBookingId?: string } = {},
): Promise<{ mode: 'live' | 'request'; slots: number[] }> {
  const grid = generateSlots(now);
  const live = !!graphConfig();
  if (grid.length === 0) return { mode: live ? 'live' : 'request', slots: [] };

  const from = grid[0];
  const to = grid[grid.length - 1] + BOOKING.durationMinutes * 60_000;

  await db.connect();
  const [own, calendar] = await Promise.all([
    Booking.find({
      active: true,
      endsAt: { $gt: new Date(from) },
      ...(opts.excludeBookingId ? { _id: { $ne: opts.excludeBookingId } } : {}),
    }).select('startsAt endsAt').lean(),
    live ? getBusyIntervals(from, to) : Promise.resolve<Interval[]>([]),
  ]);

  const busy: Interval[] = [
    ...(own as unknown as { startsAt: Date; endsAt: Date }[]).map((b) => ({ start: b.startsAt.getTime(), end: b.endsAt.getTime() })),
    ...calendar,
  ];
  return { mode: live ? 'live' : 'request', slots: removeBusy(grid, busy) };
}
