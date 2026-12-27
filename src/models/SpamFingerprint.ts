import mongoose from 'mongoose';

/* How often identical content was submitted. Stores a keyed hash of the content only; gone after 24 hours. */
const SpamFingerprintSchema = new mongoose.Schema({
  _id:       { type: String, required: true },
  count:     { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});

SpamFingerprintSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose?.models?.SpamFingerprint || mongoose.model('SpamFingerprint', SpamFingerprintSchema);
