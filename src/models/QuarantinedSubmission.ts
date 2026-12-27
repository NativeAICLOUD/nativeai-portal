import mongoose from 'mongoose';

export const QUARANTINE_DAYS = 30;

/*
 * A suspicious submission waiting for a person: nothing has been emailed yet.
 * Deleted once released or discarded, and automatically after QUARANTINE_DAYS.
 */
const QuarantinedSubmissionSchema = new mongoose.Schema({
  form:    { type: String, enum: ['contact', 'careers', 'booking'], required: true },
  score:   { type: Number, required: true },
  reasons: { type: [String], default: [] },
  // what the form handler needs to process it as if it had just arrived
  payload: { type: mongoose.Schema.Types.Mixed, required: true },
  attachment: { filename: String, content: Buffer },
  status:  { type: String, enum: ['pending', 'releasing'], default: 'pending' },
}, { timestamps: true });

QuarantinedSubmissionSchema.index({ createdAt: 1 }, { expireAfterSeconds: QUARANTINE_DAYS * 86_400 });

export default mongoose?.models?.QuarantinedSubmission
  || mongoose.model('QuarantinedSubmission', QuarantinedSubmissionSchema);
