'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-transition-progress/next';
import {
  ArrowLeft, ArrowRight, Bot, CalendarClock, CalendarPlus, CalendarX, Check, Cloud, CodeXml, Compass,
  Download, LoaderCircle, MessageSquare, RefreshCw, ServerCog, Sparkles, TriangleAlert, Video,
} from 'lucide-react';
import { Constants } from '@/Constants';
import PhoneInputField from '@/app/components/ui/PhoneInputField';
import {
  BOOKING_LIMITS as LIMITS, BOOKING_SERVICES, isBusinessEmail, isValidEmail, serviceLabel,
  type BookingServiceId, type PublicBooking,
} from '@/lib/booking/shared';
import SlotPicker from './SlotPicker';
import { useAvailability } from './useAvailability';
import {
  detectTimeZone, downloadIcs, errorCls, fieldCls, formatDay, formatTime, googleCalendarUrl, labelCls, linkBtnCls,
  optionalCls, outlookCalendarUrl, primaryBtnCls, secondaryBtnCls, timeZoneLabel,
} from './booking-client';

const SERVICE_ICONS: Record<BookingServiceId, typeof Bot> = {
  ai: Bot, cloud: Cloud, software: CodeXml, devops: ServerCog, consulting: Compass, other: Sparkles,
};

const STEPS = ['Topic', 'Time', 'Details', 'Confirmed'] as const;
type Step = 1 | 2 | 3 | 4;

type Details = { name: string; email: string; company: string; phone: string; message: string };
type DetailKey = keyof Details;

function validate(field: DetailKey, value: string): string | undefined {
  const v = value.trim();
  switch (field) {
    case 'name':
      if (!v) return 'Full name is required';
      if (v.split(/\s+/).length < 2) return 'Please enter your first and last name';
      return undefined;
    case 'email':
      if (!v) return 'Business email is required';
      if (!isValidEmail(v)) return 'Please enter a valid email address';
      if (!isBusinessEmail(v)) return 'Please use your work or company email';
      return undefined;
    case 'company':
      return v ? undefined : 'Company name is required';
    case 'phone':
      return v && v.replace(/\D/g, '').length < 6 ? 'Phone number appears too short' : undefined;
    case 'message':
      return value.length > LIMITS.message ? `${value.length - LIMITS.message} characters over the limit` : undefined;
  }
}

const SUBMIT_ERRORS: Record<string, string> = {
  already_booked: 'You already have a consultation booked with this email. Use the link in your confirmation email to reschedule it.',
  rate_limited: 'Too many attempts. Please wait a few minutes and try again.',
  invalid_request: 'Some details could not be accepted. Please check the form and try again.',
  unavailable: 'We could not reach the calendar just now. Please try again in a moment.',
};

type Props = {
  /** Reports the furthest state for anonymous funnel tracking. */
  onProgress: (step: Step, done: boolean) => void;
  onSwitchToMessage: () => void;
};

export default function BookingWizard({ onProgress, onSwitchToMessage }: Props) {
  const reduceMotion = useReducedMotion();
  const [step, setStep] = useState<Step>(1);
  const [direction, setDirection] = useState(1);
  const [service, setService] = useState<BookingServiceId | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  // Times are first rendered on step 2, after hydration, so the browser's zone is safe as initial state.
  const [timeZone, setTimeZone] = useState(detectTimeZone);
  const [details, setDetails] = useState<Details>({ name: '', email: '', company: '', phone: '', message: '' });
  const [touched, setTouched] = useState<Partial<Record<DetailKey, boolean>>>({});
  const [website, setWebsite] = useState(''); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [slotNotice, setSlotNotice] = useState<string | null>(null);
  const [result, setResult] = useState<{ booking: PublicBooking; manageUrl: string } | null>(null);

  const [requestId] = useState(() => crypto.randomUUID());
  const startedAt = useRef(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const { state: availability, reload } = useAvailability(step === 2);

  useEffect(() => { startedAt.current = Date.now(); }, []);

  useEffect(() => { onProgress(step, step === 4); }, [step, onProgress]);

  const go = (next: Step) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  // After a step change: bring the card back into view on small screens and move focus to
  // the new step's heading, so keyboard and screen-reader users follow along.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const top = rootRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollBy({ top: top - 96, behavior: reduceMotion ? 'auto' : 'smooth' });
    const timer = setTimeout(() => headingRef.current?.focus({ preventScroll: true }), 280);
    return () => clearTimeout(timer);
  }, [step, reduceMotion]);

  const errors = useMemo(
    () => Object.fromEntries((Object.keys(details) as DetailKey[]).map((k) => [k, validate(k, details[k])])) as Record<DetailKey, string | undefined>,
    [details],
  );
  const shown = (field: DetailKey) => (touched[field] ? errors[field] : undefined);
  const set = (field: DetailKey) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setDetails((d) => ({ ...d, [field]: e.target.value }));
  const blur = (field: DetailKey) => () => setTouched((t) => ({ ...t, [field]: true }));

  const slots = availability.status === 'ready' ? availability.data.slots : [];
  const requestMode = availability.status === 'ready' && availability.data.mode === 'request';
  const duration = availability.status === 'ready' ? availability.data.durationMinutes : 30;
  const slotValid = !!slot && slots.includes(slot);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, email: true, company: true, phone: true, message: true });
    if (Object.values(errors).some(Boolean) || !service || !slot || submitting) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service, start: slot, ...details, timeZone, requestId, website, elapsedMs: Date.now() - startedAt.current,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.booking) {
        setResult(data);
        go(4);
      } else if (data.error === 'slot_taken') {
        // Someone was faster — back to the calendar with fresh availability, details kept.
        setSlot(null);
        setSlotNotice('That time was just taken. Please pick another one — your details are saved.');
        void reload();
        go(2);
      } else {
        setSubmitError(SUBMIT_ERRORS[data.error] ?? SUBMIT_ERRORS.unavailable);
      }
    } catch {
      setSubmitError('You appear to be offline. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const motionProps = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, x: 14 * direction },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: -14 * direction },
        transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] as const },
      };

  const messageLink = (
    <button type="button" onClick={onSwitchToMessage} className={linkBtnCls}>
      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
      Send us a message instead
    </button>
  );

  return (
    <div ref={rootRef}>
      {/* Progress */}
      <ol className="flex items-center border-b border-[#eef0f3] bg-[#fafbfc] px-5 py-4 sm:px-7" aria-label="Booking progress">
        {STEPS.map((label, i) => {
          const n = (i + 1) as Step;
          const done = step > n || step === 4;
          const current = step === n && step !== 4;
          const reachable = done && step !== 4; // once confirmed, the steps are locked
          return (
            <li key={label} className={`flex items-center ${i < STEPS.length - 1 ? 'flex-1' : ''}`}>
              <button
                type="button"
                disabled={!reachable}
                onClick={() => go(n)}
                aria-current={current ? 'step' : undefined}
                className="flex items-center gap-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] focus-visible:ring-offset-2 disabled:cursor-default"
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-colors duration-300 ${
                    done ? 'bg-[#111] text-white' : current ? 'bg-[linear-gradient(135deg,#3b82f6_0%,#1e4fd6_100%)] text-white' : 'bg-[#eaeef2] text-[#57606a]'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /> : n}
                </span>
                <span className={`text-[13px] ${current ? 'font-semibold text-[#1f2328]' : 'hidden font-medium text-[#6e7781] sm:inline'}`}>
                  {label}
                  <span className="sr-only">{done ? ' (completed)' : ''}</span>
                </span>
              </button>
              {i < STEPS.length - 1 && (
                <span className="mx-2.5 h-px flex-1 bg-[#e1e4e8] sm:mx-3" aria-hidden="true">
                  <span className={`block h-full origin-left bg-[#111] transition-transform duration-500 ${step > n ? 'scale-x-100' : 'scale-x-0'}`} />
                </span>
              )}
            </li>
          );
        })}
      </ol>

      <div className="px-5 pb-6 pt-6 sm:px-7 sm:pb-7">
        <AnimatePresence mode="wait" initial={false}>
          {/* ── Step 1: topic ── */}
          {step === 1 && (
            <motion.div key="s1" {...motionProps}>
              <h2 ref={headingRef} tabIndex={-1} className="m-0 text-[19px] font-semibold tracking-tight text-[#111] outline-none">What can we help you with?</h2>
              <div role="radiogroup" aria-label="Topic" className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {BOOKING_SERVICES.map((s) => {
                  const Icon = SERVICE_ICONS[s.id];
                  const selected = service === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setService(s.id)}
                      onDoubleClick={() => go(2)}
                      className={`group relative flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] focus-visible:ring-offset-1 ${
                        selected ? 'border-[#2563EB] bg-[#F5F8FF] shadow-[0_0_0_1px_#2563EB]' : 'border-[#e1e4e8] bg-white hover:border-[#8c959f]'
                      }`}
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${selected ? 'bg-[#2563EB] text-white' : 'bg-[#EEF3FF] text-[#1e4fd6]'}`}>
                        <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 text-[14px] font-semibold leading-snug text-[#1f2328]">{s.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                {messageLink}
                <button type="button" disabled={!service} onClick={() => go(2)} className={primaryBtnCls}>
                  Choose a time
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}

          {/* ── Step 2: date and time ── */}
          {step === 2 && (
            <motion.div key="s2" {...motionProps}>
              <h2 ref={headingRef} tabIndex={-1} className="m-0 text-[19px] font-semibold tracking-tight text-[#111] outline-none">Choose a date and time</h2>
              <p className="mt-1 text-[13.5px] text-[#57606a]">
                {requestMode
                  ? 'Pick a time that suits you. We will confirm it by email with a Microsoft Teams invitation.'
                  : 'A 30-minute Microsoft Teams call. Highlighted days have free times.'}
              </p>

              {slotNotice && (
                <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-[#f0d9a8] bg-[#fff8e6] px-3.5 py-2.5 text-[13px] text-[#7a5200]">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {slotNotice}
                </p>
              )}

              <div className="mt-5 min-h-[300px]">
                {(availability.status === 'loading' || availability.status === 'idle') && (
                  <div aria-busy="true" aria-label="Loading available times" className="grid animate-pulse gap-5 sm:grid-cols-[minmax(0,1fr)_172px]">
                    <div>
                      <div className="mb-4 h-5 w-32 rounded bg-[#eef0f3]" />
                      <div className="grid grid-cols-7 gap-2">
                        {Array.from({ length: 35 }, (_, i) => <div key={i} className="mx-auto h-8 w-8 rounded-full bg-[#f3f4f6]" />)}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 content-start gap-2 sm:grid-cols-1">
                      {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-9 rounded-lg bg-[#f3f4f6]" />)}
                    </div>
                  </div>
                )}

                {availability.status === 'error' && (
                  <div role="alert" className="flex min-h-[300px] flex-col items-center justify-center gap-3 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#fff1f0] text-[#cf222e]"><TriangleAlert className="h-5 w-5" aria-hidden="true" /></span>
                    <p className="m-0 text-[15px] font-semibold text-[#1f2328]">We couldn’t load available times</p>
                    <p className="m-0 max-w-xs text-[13px] text-[#57606a]">This is usually temporary. Try again, or send us a message and we’ll propose a time.</p>
                    <div className="mt-1 flex flex-wrap justify-center gap-2">
                      <button type="button" onClick={() => void reload()} className={secondaryBtnCls}><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />Try again</button>
                      <button type="button" onClick={onSwitchToMessage} className={secondaryBtnCls}>Send a message</button>
                    </div>
                  </div>
                )}

                {availability.status === 'ready' && slots.length === 0 && (
                  <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EEF3FF] text-[#1e4fd6]"><CalendarX className="h-5 w-5" aria-hidden="true" /></span>
                    <p className="m-0 text-[15px] font-semibold text-[#1f2328]">We’re fully booked for the next few weeks</p>
                    <p className="m-0 max-w-xs text-[13px] text-[#57606a]">Send us a message and we’ll find a time for you personally.</p>
                    <button type="button" onClick={onSwitchToMessage} className={`${secondaryBtnCls} mt-1`}>Send a message</button>
                  </div>
                )}

                {availability.status === 'ready' && slots.length > 0 && (
                  <SlotPicker
                    slots={slots}
                    durationMinutes={duration}
                    value={slotValid ? slot : null}
                    onChange={(s) => { setSlot(s); setSlotNotice(null); }}
                    timeZone={timeZone}
                    onTimeZoneChange={setTimeZone}
                  />
                )}
              </div>

              <div className="mt-6 flex items-center justify-between gap-3">
                <button type="button" onClick={() => go(1)} className={linkBtnCls}><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />Back</button>
                <button type="button" disabled={!slotValid} onClick={() => go(3)} className={primaryBtnCls}>
                  Continue
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}

          {/* ── Step 3: details ── */}
          {step === 3 && (
            <motion.form key="s3" {...motionProps} onSubmit={submit} noValidate>
              <h2 ref={headingRef} tabIndex={-1} className="m-0 text-[19px] font-semibold tracking-tight text-[#111] outline-none">Tell us about yourself</h2>

              {slot && service && (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#dbe5ff] bg-[#F5F8FF] px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <CalendarClock className="h-[18px] w-[18px] shrink-0 text-[#1e4fd6]" aria-hidden="true" />
                    <p className="m-0 min-w-0 text-[13px] leading-snug text-[#1f2328]">
                      <span className="font-semibold">{formatDay(slot, timeZone, 'short')} · {formatTime(slot, timeZone)}</span>
                      <span className="block truncate text-[#57606a]">{serviceLabel(service)} · {duration} min · Teams</span>
                    </p>
                  </div>
                  <button type="button" onClick={() => go(2)} className={`${linkBtnCls} shrink-0 underline-offset-4 hover:underline`}>Change</button>
                </div>
              )}

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="bk-name" className={labelCls}>Full name <span className="text-[#cf222e]">*</span></label>
                  <input id="bk-name" type="text" autoComplete="name" placeholder="Jane Smith" maxLength={LIMITS.name}
                    value={details.name} onChange={set('name')} onBlur={blur('name')}
                    aria-invalid={!!shown('name')} aria-describedby={shown('name') ? 'bk-name-err' : undefined} className={fieldCls(!!shown('name'))} />
                  {shown('name') && <p id="bk-name-err" className={errorCls}>{shown('name')}</p>}
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="bk-email" className={labelCls}>Business email <span className="text-[#cf222e]">*</span></label>
                  <input id="bk-email" type="email" autoComplete="email" placeholder="jane@company.com" maxLength={LIMITS.email}
                    value={details.email} onChange={set('email')} onBlur={blur('email')}
                    aria-invalid={!!shown('email')} aria-describedby={shown('email') ? 'bk-email-err' : undefined} className={fieldCls(!!shown('email'))} />
                  {shown('email') && <p id="bk-email-err" className={errorCls}>{shown('email')}</p>}
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="bk-company" className={labelCls}>Company name <span className="text-[#cf222e]">*</span></label>
                  <input id="bk-company" type="text" autoComplete="organization" placeholder="Acme Corp" maxLength={LIMITS.company}
                    value={details.company} onChange={set('company')} onBlur={blur('company')}
                    aria-invalid={!!shown('company')} aria-describedby={shown('company') ? 'bk-company-err' : undefined} className={fieldCls(!!shown('company'))} />
                  {shown('company') && <p id="bk-company-err" className={errorCls}>{shown('company')}</p>}
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="bk-phone" className={labelCls}>Phone <span className={optionalCls}>(optional)</span></label>
                  <PhoneInputField id="bk-phone" value={details.phone} onChange={(v) => setDetails((d) => ({ ...d, phone: v }))} onBlur={blur('phone')} className={fieldCls(!!shown('phone'))} />
                  {shown('phone') && <p className={errorCls}>{shown('phone')}</p>}
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="bk-message" className={labelCls}>Project description <span className={optionalCls}>(optional)</span></label>
                  <span className={`text-[11px] tabular-nums ${details.message.length > LIMITS.message ? 'font-semibold text-[#cf222e]' : 'text-[#8c959f]'}`}>{details.message.length}/{LIMITS.message}</span>
                </div>
                <textarea id="bk-message" rows={3} placeholder="What are you building or trying to solve? A few lines help us prepare."
                  value={details.message} onChange={set('message')} onBlur={blur('message')}
                  aria-invalid={!!shown('message')} className={`${fieldCls(!!shown('message'))} resize-none`} />
                {shown('message') && <p className={errorCls}>{shown('message')}</p>}
              </div>

              {/* Honeypot: invisible to people and assistive tech; only bots fill it. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label htmlFor="bk-website">Website</label>
                <input id="bk-website" type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </div>

              {submitError && (
                <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-[#ffcecb] bg-[#fff1f0] px-3.5 py-2.5 text-[13px] text-[#a40e26]">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {submitError}
                </p>
              )}

              <div className="mt-6 flex items-center justify-between gap-3">
                <button type="button" onClick={() => go(2)} className={linkBtnCls}><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />Back</button>
                <button type="submit" disabled={submitting} className={primaryBtnCls}>
                  {submitting ? (
                    <><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />Booking…</>
                  ) : (
                    <>{requestMode ? 'Request this time' : 'Confirm booking'}<ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></>
                  )}
                </button>
              </div>
              <p className="mt-4 text-right text-[11.5px] text-[#8c959f]">
                By booking you agree to our{' '}
                <Link href={Constants.PAGES.PRIVACY} className="underline hover:text-[#1f2328]">Privacy Policy</Link>.
              </p>
            </motion.form>
          )}

          {/* ── Step 4: confirmation ── */}
          {step === 4 && result && (
            <motion.div key="s4" {...motionProps} role="status">
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2563EB]/10 text-[#2563EB]">
                  <Check className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                </span>
                <div>
                  <h2 ref={headingRef} tabIndex={-1} className="m-0 text-[21px] font-semibold tracking-tight text-[#111] outline-none">
                    {result.booking.status === 'confirmed' ? `You’re booked, ${result.booking.firstName}.` : `Request received, ${result.booking.firstName}.`}
                  </h2>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-[#57606a]">
                    {result.booking.status === 'confirmed'
                      ? <>A confirmation and your Microsoft Teams invitation are on their way to <span className="font-medium text-[#1f2328]">{result.booking.email}</span>.</>
                      : <>We’ve reserved this time and will confirm it with a Microsoft Teams invitation to <span className="font-medium text-[#1f2328]">{result.booking.email}</span>.</>}
                  </p>
                </div>
              </div>

              <dl className="mt-5 divide-y divide-[#eef0f3] rounded-xl border border-[#e1e4e8] text-[13.5px]">
                {[
                  ['Date', formatDay(result.booking.start, timeZone)],
                  ['Time', `${formatTime(result.booking.start, timeZone)} – ${formatTime(result.booking.end, timeZone)} · ${timeZoneLabel(timeZone, result.booking.start)}`],
                  ['Topic', serviceLabel(result.booking.service)],
                ].map(([term, value]) => (
                  <div key={term} className="flex gap-4 px-4 py-2.5">
                    <dt className="w-14 shrink-0 text-[#6e7781]">{term}</dt>
                    <dd className="m-0 font-medium text-[#1f2328]">{value}</dd>
                  </div>
                ))}
                <div className="flex gap-4 px-4 py-2.5">
                  <dt className="w-14 shrink-0 text-[#6e7781]">Where</dt>
                  <dd className="m-0 flex items-center gap-1.5 font-medium text-[#1f2328]">
                    <Video className="h-4 w-4 text-[#1e4fd6]" aria-hidden="true" />
                    {result.booking.joinUrl
                      ? <a href={result.booking.joinUrl} target="_blank" rel="noopener noreferrer" className="text-[#1e4fd6] underline-offset-4 hover:underline">Join on Microsoft Teams</a>
                      : 'Microsoft Teams · link in your invitation'}
                  </dd>
                </div>
              </dl>

              <p className="mb-2 mt-5 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-[#6e7781]">
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />Add to your calendar
              </p>
              <div className="flex flex-wrap gap-2">
                <a href={outlookCalendarUrl(result.booking)} target="_blank" rel="noopener noreferrer" className={`${secondaryBtnCls} !h-9 !px-4 !text-[13px]`}>Outlook</a>
                <a href={googleCalendarUrl(result.booking)} target="_blank" rel="noopener noreferrer" className={`${secondaryBtnCls} !h-9 !px-4 !text-[13px]`}>Google</a>
                <button type="button" onClick={() => downloadIcs(result.booking)} className={`${secondaryBtnCls} !h-9 !px-4 !text-[13px]`}>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />Apple / .ics
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#eef0f3] pt-4">
                <span className="text-[13px] text-[#57606a]">Plans changed?</span>
                <a href={`${result.manageUrl}&action=reschedule`} className={`${linkBtnCls} !text-[#1e4fd6] underline-offset-4 hover:underline`}>Reschedule</a>
                <a href={`${result.manageUrl}&action=cancel`} className={`${linkBtnCls} underline-offset-4 hover:underline`}>Cancel booking</a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
