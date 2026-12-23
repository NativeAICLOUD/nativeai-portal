'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Check, Cloud, CodeXml, Compass, Mail, Phone, ServerCog } from 'lucide-react';
import { Constants } from '@/Constants';
import { Eyebrow } from '@/app/components/partials/services/ServiceUI';
import BookingWizard from './BookingWizard';
import MessageForm from './MessageForm';
import { track } from './booking-client';

const CAPABILITIES = [
  { icon: Bot, label: 'AI & Agentic Automation' },
  { icon: Cloud, label: 'Cloud Architecture & Modernization' },
  { icon: CodeXml, label: 'Custom Software Engineering' },
  { icon: ServerCog, label: 'DevOps & Infrastructure' },
  { icon: Compass, label: 'Technical & Strategic Consulting' },
];

const BENEFITS = [
  'Free 30-minute consultation',
  'Direct access to technical experts',
  'Practical recommendations tailored to your business',
  'Microsoft Teams meeting',
  'No commitment',
];

/**
 * The "Let's talk" experience: the pitch on the left, the booking wizard (or the
 * message form) on the right. Rendered on /get-in-touch and /schedule-call.
 */
export default function BookingExperience() {
  const [mode, setMode] = useState<'book' | 'message'>('book');

  // Anonymous funnel tracking: which step was reached, and whether the visitor finished.
  const funnel = useRef({ step: 1, done: false, messageSent: false, reported: false });

  const onProgress = useCallback((step: 1 | 2 | 3 | 4, done: boolean) => {
    const f = funnel.current;
    if (done && !f.done) track('completed', 4);
    else if (!done && step !== f.step) track('step_view', step);
    f.step = step;
    f.done = done;
  }, []);

  useEffect(() => {
    track('step_view', 1);
    const reportAbandon = () => {
      const f = funnel.current;
      // Abandoned = got past the first step, then left without booking or writing to us.
      if (f.step > 1 && !f.done && !f.messageSent && !f.reported) {
        f.reported = true;
        track('abandoned', f.step);
      }
    };
    window.addEventListener('pagehide', reportAbandon);
    return () => {
      window.removeEventListener('pagehide', reportAbandon);
      reportAbandon(); // client-side navigation away
    };
  }, []);

  const switchToMessage = useCallback(() => {
    track('message_switch', funnel.current.step);
    setMode('message');
  }, []);

  return (
    <section className="hero-bg-blue font-switzer">
      <div className="mx-auto grid max-w-[1240px] grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-9 px-5 pb-16 pt-28 sm:px-8 sm:pt-32 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:grid-rows-[auto_1fr] lg:pb-24 xl:gap-x-20">

        {/* Intro */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:pt-3">
          <Eyebrow>Let&apos;s talk</Eyebrow>
          <h1 className="m-0 mt-4 text-[38px] font-medium leading-[1.04] tracking-tight text-[#111] sm:text-[48px] xl:text-[56px]">
            Great ideas start with a conversation.
          </h1>
          <p className="mt-5 max-w-[520px] text-[17px] font-light leading-[1.55] text-[#111] sm:text-[18px]">
            Talk directly with our AI and cloud engineers.
          </p>
        </div>

        {/* Booking card — right column on desktop, directly under the intro on phones */}
        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="overflow-hidden rounded-[24px] border border-[#e6e6e6] bg-white shadow-[0_24px_64px_rgba(15,23,42,0.08),0_2px_4px_rgba(15,23,42,0.04)]">
            {/* The wizard stays mounted while the message form is open, so nothing entered is lost. */}
            <div className={mode === 'book' ? '' : 'hidden'}>
              <BookingWizard onProgress={onProgress} onSwitchToMessage={switchToMessage} />
            </div>
            {mode === 'message' && (
              <MessageForm
                onBack={() => setMode('book')}
                onSent={() => { funnel.current.messageSent = true; track('message_sent'); }}
              />
            )}
          </div>
        </div>

        {/* Capabilities and benefits */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <h2 className="m-0 text-[12px] font-medium uppercase tracking-[0.14em] text-[#6b7280]">What we can help with</h2>
          <ul className="m-0 mt-3 list-none divide-y divide-[#111]/[0.07] p-0">
            {CAPABILITIES.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3 py-2.5">
                <Icon className="h-[18px] w-[18px] shrink-0 text-[#2563EB]" strokeWidth={1.8} aria-hidden="true" />
                <span className="text-[15px] font-medium text-[#111]">{label}</span>
              </li>
            ))}
          </ul>

          <div className="mt-7 rounded-2xl border border-[#111]/[0.08] bg-white/70 p-5 backdrop-blur-sm">
            <h2 className="m-0 text-[15px] font-semibold text-[#111]">What you get</h2>
            <ul className="m-0 mt-3 grid list-none gap-x-5 gap-y-2.5 p-0 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {BENEFITS.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[14px] leading-snug text-[#111]">
                  <span className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#111]">
                    <Check className="h-3 w-3 text-white" strokeWidth={3} aria-hidden="true" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13.5px] text-[#4b5563]">
            <a href={`mailto:${Constants.MAIL}`} className="inline-flex items-center gap-2 font-medium transition-colors hover:text-[#111]">
              <Mail className="h-4 w-4" aria-hidden="true" />{Constants.MAIL}
            </a>
            <a href={`tel:${Constants.PHONE.replace(/\s/g, '')}`} className="inline-flex items-center gap-2 font-medium transition-colors hover:text-[#111]">
              <Phone className="h-4 w-4" aria-hidden="true" />{Constants.PHONE}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
