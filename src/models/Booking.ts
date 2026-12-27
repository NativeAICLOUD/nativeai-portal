import mongoose from 'mongoose';

const BookingSchema = new mongoose.Schema({
  service:      { type: String, required: true },
  startsAt:     { type: Date, required: true },
  endsAt:       { type: Date, required: true },
  name:         { type: String, required: true, trim: true },
  email:        { type: String, required: true, trim: true, lowercase: true },
  company:      { type: String, required: true, trim: true },
  phone:        { type: String, default: '' },
  message:      { type: String, default: '' },
  timeZone:     { type: String, default: 'UTC' },
  // confirmed: on the Microsoft 365 calendar · pending: requested while the calendar is not connected
  status:       { type: String, enum: ['confirmed', 'pending', 'cancelled'], required: true },
  // true while the booking holds its slot; cleared on cancellation
  active:       { type: Boolean, default: true },
  // suspicious submission waiting for review: no emails and no calendar event until released
  held:         { type: Boolean, default: false },
  graphEventId: { type: String, default: null },
  joinUrl:      { type: String, default: null },
  // client-generated idempotency key — a retried submit returns the same booking
  requestId:    { type: String, required: true, unique: true },
  // internal only — never returned by the public API
  aiSummary:    { type: String, default: null },
}, { timestamps: true });

// One active booking per slot, enforced by the database — the last line of defence against double-booking.
BookingSchema.index({ startsAt: 1 }, { unique: true, partialFilterExpression: { active: true } });
BookingSchema.index({ email: 1, startsAt: 1 });

export default mongoose?.models?.Booking || mongoose.model('Booking', BookingSchema);
