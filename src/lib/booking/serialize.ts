import type { BookingEmailData } from './emails';
import type { PublicBooking } from './shared';

export function toPublicBooking(doc: any): PublicBooking {
  return {
    id: String(doc._id),
    service: doc.service,
    start: doc.startsAt.toISOString(),
    end: doc.endsAt.toISOString(),
    status: doc.status,
    joinUrl: doc.joinUrl || null,
    email: doc.email,
    firstName: String(doc.name).split(/\s+/)[0] || doc.name,
  };
}

export function toEmailData(doc: any): BookingEmailData {
  return {
    id: String(doc._id),
    service: doc.service,
    startsAt: doc.startsAt,
    name: doc.name,
    email: doc.email,
    company: doc.company,
    phone: doc.phone,
    message: doc.message,
    timeZone: doc.timeZone,
    status: doc.status,
    joinUrl: doc.joinUrl,
  };
}
