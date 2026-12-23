import mongoose from 'mongoose';

/*
 * Aggregate booking-funnel counters: one document per day, event and step.
 * Deliberately holds no visitor data — no IP, session, user agent or form content.
 */
const BookingFunnelStatSchema = new mongoose.Schema({
  day:   { type: String, required: true }, // YYYY-MM-DD (UTC)
  event: { type: String, required: true },
  step:  { type: Number, default: 0 },
  count: { type: Number, default: 0 },
});

BookingFunnelStatSchema.index({ day: 1, event: 1, step: 1 }, { unique: true });

export default mongoose?.models?.BookingFunnelStat || mongoose.model('BookingFunnelStat', BookingFunnelStatSchema);
