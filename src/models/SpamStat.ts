import mongoose from 'mongoose';

/* Daily totals per form: outcomes (accepted, quarantined, blocked, limited …) and reasons. No visitor data. */
const SpamStatSchema = new mongoose.Schema({
  day:   { type: String, required: true }, // YYYY-MM-DD (UTC)
  form:  { type: String, required: true },
  kind:  { type: String, enum: ['outcome', 'reason'], required: true },
  key:   { type: String, required: true },
  count: { type: Number, default: 0 },
});

SpamStatSchema.index({ day: 1, form: 1, kind: 1, key: 1 }, { unique: true });

export default mongoose?.models?.SpamStat || mongoose.model('SpamStat', SpamStatSchema);
