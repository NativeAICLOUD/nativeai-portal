import { graphConfig, type GraphConfig } from './config';
import type { Interval } from './slots';

/*
 * Minimal Microsoft Graph client for the booking flow — app-only (client credentials),
 * plain fetch, no SDK. Needs the application permission Calendars.ReadWrite, ideally
 * scoped to the organizer mailbox with an application access policy / RBAC for Applications.
 */

const GRAPH = 'https://graph.microsoft.com/v1.0';
const TIMEOUT_MS = 12_000;

let cachedToken: { value: string; expiresAt: number; clientId: string } | null = null;

async function getToken(cfg: GraphConfig): Promise<string> {
  if (cachedToken && cachedToken.clientId === cfg.clientId && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value;
  }
  const res = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(cfg.tenantId)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      scope: 'https://graph.microsoft.com/.default',
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Graph token request failed (${res.status})`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000, clientId: cfg.clientId };
  return data.access_token;
}

async function graph<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const cfg = graphConfig();
  if (!cfg) throw new Error('Microsoft Graph is not configured');
  const token = await getToken(cfg);
  const res = await fetch(`${GRAPH}/users/${encodeURIComponent(cfg.organizer)}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'outlook.timezone="UTC"',
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!res.ok) {
    // Graph error bodies can echo request data — log the code only.
    const code = await res.json().then((j) => j?.error?.code, () => undefined);
    throw new Error(`Graph ${init.method ?? 'GET'} ${path.split('/')[1]} failed (${res.status}${code ? ` ${code}` : ''})`);
  }
  return (res.status === 202 || res.status === 204 ? null : await res.json()) as T;
}

/** Graph wants wall-clock strings plus a zone; we always talk UTC. */
const graphTime = (ms: number) => ({ dateTime: new Date(ms).toISOString().slice(0, 19), timeZone: 'UTC' });
const parseGraphTime = (t: { dateTime: string }) => Date.parse(`${t.dateTime.slice(0, 19)}Z`);

/** Busy intervals on the organizer's calendar (anything not marked free). */
export async function getBusyIntervals(from: number, to: number): Promise<Interval[]> {
  const cfg = graphConfig();
  if (!cfg) return [];
  type Schedule = {
    error?: { message?: string };
    scheduleItems?: { status: string; start: { dateTime: string }; end: { dateTime: string } }[];
  };
  const data = await graph<{ value: Schedule[] }>('/calendar/getSchedule', {
    method: 'POST',
    body: { schedules: [cfg.organizer], startTime: graphTime(from), endTime: graphTime(to), availabilityViewInterval: 30 },
  });
  const schedule = data.value?.[0];
  if (!schedule || schedule.error) throw new Error('Graph getSchedule returned no schedule for the organizer');
  return (schedule.scheduleItems ?? [])
    .filter((item) => item.status !== 'free')
    .map((item) => ({ start: parseGraphTime(item.start), end: parseGraphTime(item.end) }));
}

/**
 * Creates the calendar event with a Teams meeting. Graph emails the invitation to the
 * attendee. `transactionId` makes retries idempotent — Graph will not create a duplicate.
 */
export async function createMeeting(input: {
  transactionId: string;
  subject: string;
  bodyHtml: string;
  start: number;
  end: number;
  attendee: { name: string; email: string };
}): Promise<{ id: string; joinUrl: string | null }> {
  const event = await graph<{ id: string; onlineMeeting?: { joinUrl?: string } | null }>('/events', {
    method: 'POST',
    body: {
      subject: input.subject,
      body: { contentType: 'HTML', content: input.bodyHtml },
      start: graphTime(input.start),
      end: graphTime(input.end),
      attendees: [{ emailAddress: { address: input.attendee.email, name: input.attendee.name }, type: 'required' }],
      isOnlineMeeting: true,
      onlineMeetingProvider: 'teamsForBusiness',
      allowNewTimeProposals: false,
      transactionId: input.transactionId,
    },
  });
  return { id: event.id, joinUrl: event.onlineMeeting?.joinUrl ?? null };
}

/** Moves the event; Graph sends the attendee an updated invitation. */
export async function moveMeeting(eventId: string, start: number, end: number): Promise<void> {
  await graph(`/events/${encodeURIComponent(eventId)}`, {
    method: 'PATCH',
    body: { start: graphTime(start), end: graphTime(end) },
  });
}

/** Cancels the event; Graph sends the attendee a cancellation. */
export async function cancelMeeting(eventId: string, comment: string): Promise<void> {
  await graph(`/events/${encodeURIComponent(eventId)}/cancel`, { method: 'POST', body: { comment } });
}
