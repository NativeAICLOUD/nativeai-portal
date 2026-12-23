/* Server-side booking configuration. Credentials never leave the server. */

export const BOOKING = {
  /** Time zone the team works in — slots are generated in this zone. */
  timeZone: process.env.BOOKING_TIMEZONE || 'Europe/Zurich',
  durationMinutes: 30,
  /** Bookable window per working day, in the team's time zone. */
  dayStartHour: 9,
  dayEndHour: 17,
  /** 0 = Sunday … 6 = Saturday */
  workDays: [1, 2, 3, 4, 5],
  minNoticeHours: 4,
  horizonDays: 30,
} as const;

export type GraphConfig = { tenantId: string; clientId: string; clientSecret: string; organizer: string };

/**
 * Microsoft Graph app registration (client-credentials flow) and the mailbox whose
 * calendar is booked. Returns null when not configured — bookings then run in
 * "request" mode: stored and emailed, confirmed by a person.
 */
export function graphConfig(): GraphConfig | null {
  const tenantId = process.env.MS_GRAPH_TENANT_ID;
  const clientId = process.env.MS_GRAPH_CLIENT_ID;
  const clientSecret = process.env.MS_GRAPH_CLIENT_SECRET;
  const organizer = process.env.BOOKING_ORGANIZER_EMAIL;
  if (!tenantId || !clientId || !clientSecret || !organizer) return null;
  return { tenantId, clientId, clientSecret, organizer };
}
