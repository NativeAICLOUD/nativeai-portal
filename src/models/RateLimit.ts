import mongoose from 'mongoose';

/*
 * One document per limited key (a keyed hash of an IP or email, never the value itself)
 * holding the timestamps inside the current window. Removed by the TTL index once idle.
 */
const RateLimitSchema = new mongoose.Schema({
  _id:       { type: String, required: true },
  hits:      { type: [{ _id: false, i: String, t: Number }], default: [] },
  expiresAt: { type: Date, required: true },
});

RateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose?.models?.RateLimit || mongoose.model('RateLimit', RateLimitSchema);
