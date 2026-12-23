import { createHmac, timingSafeEqual } from 'crypto';

/*
 * Stateless manage-link tokens: HMAC of the booking id. Whoever holds the link from the
 * confirmation screen / email can reschedule or cancel that one booking, nothing else.
 */

function secret(): string {
  const value = process.env.BOOKING_SECRET || process.env.AUTH_SECRET || process.env.JWT_SECRET;
  if (!value) throw new Error('BOOKING_SECRET (or AUTH_SECRET) must be set to sign booking links');
  return value;
}

export function manageToken(bookingId: string): string {
  return createHmac('sha256', secret()).update(`booking:${bookingId}`).digest('base64url');
}

export function verifyManageToken(bookingId: string, token: string | null | undefined): boolean {
  if (!token) return false;
  const expected = Buffer.from(manageToken(bookingId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function manageUrl(origin: string, bookingId: string): string {
  return `${origin}/get-in-touch/manage?b=${bookingId}&t=${manageToken(bookingId)}`;
}
