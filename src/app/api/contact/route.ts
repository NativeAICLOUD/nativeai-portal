import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isValidEmail } from '@/lib/booking/shared';
import { sendContactEmail } from '@/lib/contact/email';
import { guardSubmission, limitByIp } from '@/lib/spam/guard';
import { quarantine } from '@/lib/spam/quarantine';
import { HONEYPOT_FIELD } from '@/lib/spam/shared';

const bodySchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().max(160).refine(isValidEmail),
  company: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(32).optional(),
  topic: z.string().trim().min(1).max(120),
  message: z.string().trim().max(4000).optional(),
  // spam traps: a hidden field people never fill, and the time spent on the form
  [HONEYPOT_FIELD]: z.string().max(500).optional().catch('invalid'),
  elapsedMs: z.number().optional().catch(undefined),
});

export async function POST(request: Request) {
  const flooded = await limitByIp(request, 'contact');
  if (flooded) return flooded;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }
  const { [HONEYPOT_FIELD]: honeypot, elapsedMs, ...data } = parsed.data;

  const guard = await guardSubmission(request, {
    form: 'contact',
    scope: 'lead',
    email: data.email,
    content: { name: data.name, other: [data.company, data.topic], message: data.message, honeypot, elapsedMs },
  });
  if (guard.action === 'deny') return guard.response;

  try {
    if (guard.action === 'quarantine') await quarantine('contact', guard, data);
    else await sendContactEmail(data);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[contact] failed:', err instanceof Error ? err.message : err);
    await guard.refund();
    return NextResponse.json({ error: 'Failed to send email' }, { status: 500 });
  }
}
