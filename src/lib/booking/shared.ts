/*
 * Booking constants and helpers shared by the wizard (client) and the booking API (server).
 * Keep this file free of server-only imports.
 */

export const BOOKING_SERVICES = [
  { id: 'ai', label: 'AI & Agentic Automation' },
  { id: 'cloud', label: 'Cloud Architecture & Modernization' },
  { id: 'software', label: 'Custom Software Engineering' },
  { id: 'devops', label: 'DevOps & Infrastructure' },
  { id: 'consulting', label: 'Technical & Strategic Consulting' },
  { id: 'other', label: 'Something else' },
] as const;

export type BookingServiceId = (typeof BOOKING_SERVICES)[number]['id'];
export const BOOKING_SERVICE_IDS = BOOKING_SERVICES.map((s) => s.id) as [BookingServiceId, ...BookingServiceId[]];

export function serviceLabel(id: string): string {
  return BOOKING_SERVICES.find((s) => s.id === id)?.label ?? 'Consultation';
}

export const BOOKING_LIMITS = { name: 100, email: 160, company: 120, phone: 32, message: 1000 } as const;

const PERSONAL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'hotmail.com', 'outlook.com',
  'icloud.com', 'aol.com', 'live.com', 'msn.com', 'gmx.ch', 'gmx.de', 'gmx.net', 'bluewin.ch', 'proton.me', 'protonmail.com',
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export function isBusinessEmail(value: string): boolean {
  const domain = value.trim().split('@')[1]?.toLowerCase();
  return !!domain && !PERSONAL_DOMAINS.has(domain);
}

/** What the API returns for a booking — never includes internal notes or the AI summary. */
export type PublicBooking = {
  id: string;
  service: BookingServiceId;
  start: string;
  end: string;
  /** confirmed: on the calendar with a Teams invite · pending: requested, confirmed by a person */
  status: 'confirmed' | 'pending' | 'cancelled';
  joinUrl: string | null;
  email: string;
  firstName: string;
};

export type AvailabilityResponse = {
  /** live: slots checked against the Microsoft 365 calendar · request: calendar not connected */
  mode: 'live' | 'request';
  timeZone: string;
  durationMinutes: number;
  slots: string[];
};

export const FUNNEL_EVENTS = ['step_view', 'completed', 'abandoned', 'message_switch', 'message_sent'] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];
