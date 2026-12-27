import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isValidEmail } from '@/lib/booking/shared';
import { sendApplicationEmails, type Cv } from '@/lib/careers/email';
import { guardSubmission, limitByIp } from '@/lib/spam/guard';
import { quarantine } from '@/lib/spam/quarantine';
import { HONEYPOT_FIELD } from '@/lib/spam/shared';

const CV_MAX_BYTES = 10 * 1024 * 1024;
/** The same file types the form accepts. */
const CV_NAME = /\.(pdf|docx?|jpe?g|png)$/i;

const bodySchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().max(160).refine(isValidEmail),
  phone: z.string().trim().max(40).optional(),
  // single line: both end up in email subjects
  jobTitle: z.string().trim().min(1).max(150).regex(/^[^\r\n]*$/),
  jobSlug: z.string().trim().max(150).optional().default(''),
  why: z.string().trim().max(10_000).optional(),
  cover: z.string().trim().max(20_000).optional(),
  [HONEYPOT_FIELD]: z.string().max(500).optional().catch('invalid'),
  elapsedMs: z.coerce.number().optional().catch(undefined),
});

export async function POST(request: Request) {
  const flooded = await limitByIp(request, 'careers');
  if (flooded) return flooded;

  const form = await request.formData().catch(() => null);
  const cvFile = form?.get('cv');
  const fields = form && Object.fromEntries([...form].filter(([, value]) => typeof value === 'string'));
  const parsed = bodySchema.safeParse(fields);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  let cv: Cv | null = null;
  if (cvFile instanceof File && cvFile.size > 0) {
    if (cvFile.size > CV_MAX_BYTES || !CV_NAME.test(cvFile.name)) {
      return NextResponse.json({ error: 'Unsupported CV file' }, { status: 400 });
    }
    cv = { filename: cvFile.name.slice(-200), content: Buffer.from(await cvFile.arrayBuffer()) };
  }

  const { [HONEYPOT_FIELD]: honeypot, elapsedMs, ...data } = parsed.data;
  const guard = await guardSubmission(request, {
    form: 'careers',
    scope: 'lead',
    email: data.email,
    content: {
      name: data.name,
      message: [data.why, data.cover].filter(Boolean).join('\n\n'),
      honeypot,
      elapsedMs,
      dedupeScope: data.jobSlug || data.jobTitle, // one cover letter for several jobs is normal
    },
  });
  if (guard.action === 'deny') return guard.response;

  try {
    if (guard.action === 'quarantine') await quarantine('careers', guard, data, cv);
    else await sendApplicationEmails(data, cv);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[careers/apply] error:', err instanceof Error ? err.message : err);
    await guard.refund();
    return NextResponse.json({ error: 'Failed to send application' }, { status: 500 });
  }
}
