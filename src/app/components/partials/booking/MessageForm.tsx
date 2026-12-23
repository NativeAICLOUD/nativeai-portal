'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, LoaderCircle, TriangleAlert } from 'lucide-react';
import { useContactSubjects } from '@/lib/useContactSubjects';
import { isValidEmail } from '@/lib/booking/shared';
import { errorCls, fieldCls, labelCls, linkBtnCls, optionalCls, primaryBtnCls, secondaryBtnCls } from './booking-client';

const MESSAGE_MAX = 2000;
const EMPTY = { name: '', email: '', company: '', topic: '', message: '' };
type Key = keyof typeof EMPTY;

function validate(field: Key, value: string): string | undefined {
  const v = value.trim();
  if (field === 'name') return v ? undefined : 'Your name is required';
  if (field === 'email') return !v ? 'Email is required' : isValidEmail(v) ? undefined : 'Please enter a valid email address';
  if (field === 'message') return !v ? 'Please write a short message' : value.length > MESSAGE_MAX ? `${value.length - MESSAGE_MAX} characters over the limit` : undefined;
  return undefined;
}

/** The "Send us a message" alternative to booking — posts to the existing /api/contact endpoint. */
export default function MessageForm({ onBack, onSent }: { onBack: () => void; onSent: () => void }) {
  const subjects = useContactSubjects();
  const [form, setForm] = useState(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<Key, boolean>>>({});
  const [website, setWebsite] = useState(''); // honeypot
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const set = (field: Key) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));
  const blur = (field: Key) => () => setTouched((t) => ({ ...t, [field]: true }));
  const shown = (field: Key) => (touched[field] ? validate(field, form[field]) : undefined);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, email: true, message: true });
    if ((Object.keys(form) as Key[]).some((k) => validate(k, form[k])) || status === 'sending') return;
    setStatus('sending');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, topic: form.topic || 'General enquiry', website }),
      });
      if (!res.ok) throw new Error('server');
      setStatus('sent');
      onSent();
    } catch {
      setStatus('error');
    }
  };

  if (status === 'sent') {
    return (
      <div role="status" className="flex flex-col items-center px-6 py-14 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2563EB]/10 text-[#2563EB]"><Check className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" /></span>
        <h2 className="m-0 mt-4 text-[21px] font-semibold tracking-tight text-[#111]">Message sent</h2>
        <p className="mt-1.5 max-w-xs text-[13.5px] leading-relaxed text-[#57606a]">
          Thanks, {form.name.trim().split(/\s+/)[0]}. One of our engineers will reply to {form.email.trim()} within one business day.
        </p>
        <button type="button" onClick={onBack} className={`${secondaryBtnCls} mt-6`}>Book a call as well</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="px-5 pb-6 pt-6 sm:px-7 sm:pb-7">
      <h2 className="m-0 text-[19px] font-semibold tracking-tight text-[#111]">Send us a message</h2>
      <p className="mt-1 text-[13.5px] text-[#57606a]">Not ready for a call? Write to us and an engineer will reply within one business day.</p>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="msg-name" className={labelCls}>Name <span className="text-[#cf222e]">*</span></label>
          <input id="msg-name" type="text" autoComplete="name" placeholder="Jane Smith" maxLength={100} value={form.name} onChange={set('name')} onBlur={blur('name')} aria-invalid={!!shown('name')} className={fieldCls(!!shown('name'))} />
          {shown('name') && <p className={errorCls}>{shown('name')}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="msg-email" className={labelCls}>Email <span className="text-[#cf222e]">*</span></label>
          <input id="msg-email" type="email" autoComplete="email" placeholder="jane@company.com" maxLength={160} value={form.email} onChange={set('email')} onBlur={blur('email')} aria-invalid={!!shown('email')} className={fieldCls(!!shown('email'))} />
          {shown('email') && <p className={errorCls}>{shown('email')}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="msg-company" className={labelCls}>Company <span className={optionalCls}>(optional)</span></label>
          <input id="msg-company" type="text" autoComplete="organization" placeholder="Acme Corp" maxLength={120} value={form.company} onChange={set('company')} className={fieldCls()} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="msg-topic" className={labelCls}>Topic <span className={optionalCls}>(optional)</span></label>
          <select id="msg-topic" value={form.topic} onChange={set('topic')} className={`${fieldCls()} cursor-pointer ${form.topic ? '' : '!text-[#6e7781]'}`}>
            <option value="">Select a topic</option>
            {subjects.map((s) => <option key={s} value={s} className="text-[#1f2328]">{s}</option>)}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-1.5">
        <label htmlFor="msg-message" className={labelCls}>Message <span className="text-[#cf222e]">*</span></label>
        <textarea id="msg-message" rows={5} placeholder="How can we help?" value={form.message} onChange={set('message')} onBlur={blur('message')} aria-invalid={!!shown('message')} className={`${fieldCls(!!shown('message'))} resize-none`} />
        {shown('message') && <p className={errorCls}>{shown('message')}</p>}
      </div>

      {/* Honeypot: invisible to people and assistive tech; only bots fill it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="msg-website">Website</label>
        <input id="msg-website" type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      {status === 'error' && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-[#ffcecb] bg-[#fff1f0] px-3.5 py-2.5 text-[13px] text-[#a40e26]">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Your message could not be sent. Please try again in a moment.
        </p>
      )}

      <div className="mt-6 flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className={linkBtnCls}><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />Back to booking</button>
        <button type="submit" disabled={status === 'sending'} className={primaryBtnCls}>
          {status === 'sending'
            ? <><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />Sending…</>
            : <>Send message<ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></>}
        </button>
      </div>
    </form>
  );
}
