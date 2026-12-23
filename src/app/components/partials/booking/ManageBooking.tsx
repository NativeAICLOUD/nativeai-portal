'use client';

import { useEffect, useState } from 'react';
import { Link } from 'react-transition-progress/next';
import { ArrowLeft, CalendarX, Check, LoaderCircle, RefreshCw, TriangleAlert, Video } from 'lucide-react';
import { Constants } from '@/Constants';
import { serviceLabel, type PublicBooking } from '@/lib/booking/shared';
import SlotPicker from './SlotPicker';
import { useAvailability } from './useAvailability';
import { detectTimeZone, formatDay, formatTime, linkBtnCls, primaryBtnCls, secondaryBtnCls, timeZoneLabel } from './booking-client';

type View = 'details' | 'reschedule' | 'cancel';
type Load = { status: 'loading' | 'missing' | 'error' } | { status: 'ready'; booking: PublicBooking };

const ACTION_ERRORS: Record<string, string> = {
  slot_taken: 'That time is no longer available. Please pick another one.',
  not_changeable: 'This booking can no longer be changed online. Please email us instead.',
  rate_limited: 'Too many attempts. Please wait a few minutes and try again.',
};

/** Reschedule or cancel a booking, reached through the signed link from the confirmation. */
export default function ManageBooking({ id, token, initialAction }: { id: string; token: string; initialAction?: string }) {
  const api = `/api/booking/${encodeURIComponent(id)}?t=${encodeURIComponent(token)}`;
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [view, setView] = useState<View>('details');
  // Only rendered after the booking has loaded on the client, so the browser's zone is safe as initial state.
  const [timeZone, setTimeZone] = useState(detectTimeZone);
  const [now] = useState(() => Date.now());
  const [slot, setSlot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { state: availability, reload } = useAvailability(view === 'reschedule');

  useEffect(() => {
    let cancelled = false;
    fetch(api, { cache: 'no-store' })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 404 || res.status === 400) return setLoad({ status: 'missing' });
        if (!res.ok) return setLoad({ status: 'error' });
        const { booking } = (await res.json()) as { booking: PublicBooking };
        setLoad({ status: 'ready', booking });
        const changeable = booking.status !== 'cancelled' && Date.parse(booking.start) > Date.now();
        if (changeable && (initialAction === 'reschedule' || initialAction === 'cancel')) setView(initialAction);
      })
      .catch(() => { if (!cancelled) setLoad({ status: 'error' }); });
    return () => { cancelled = true; };
  }, [api, initialAction]);

  const act = async (method: 'PATCH' | 'DELETE', body?: unknown) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(api, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.booking) {
        setError(ACTION_ERRORS[data.error] ?? 'Something went wrong on our side. Please try again in a moment.');
        if (data.error === 'slot_taken') { setSlot(null); void reload(); }
        return;
      }
      setLoad({ status: 'ready', booking: data.booking });
      setNotice(method === 'PATCH' ? 'Your consultation has been moved. An updated invitation is on its way.' : null);
      setSlot(null);
      setView('details');
      if (method === 'PATCH') void reload();
    } catch {
      setError('You appear to be offline. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const card = 'mx-auto w-full max-w-[640px] overflow-hidden rounded-[24px] border border-[#e6e6e6] bg-white shadow-[0_24px_64px_rgba(15,23,42,0.08),0_2px_4px_rgba(15,23,42,0.04)]';
  const bookAgain = <Link href={Constants.PAGES.GET_IN_TOUCH} className={primaryBtnCls}>Book a new time</Link>;

  if (load.status === 'loading') {
    return (
      <div className={`${card} flex min-h-[280px] items-center justify-center`} aria-busy="true">
        <LoaderCircle className="h-6 w-6 animate-spin text-[#8c959f]" aria-label="Loading your booking" />
      </div>
    );
  }

  if (load.status !== 'ready') {
    const missing = load.status === 'missing';
    return (
      <div className={`${card} flex flex-col items-center gap-3 px-6 py-12 text-center`} role="alert">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#fff1f0] text-[#cf222e]"><TriangleAlert className="h-5 w-5" aria-hidden="true" /></span>
        <h1 className="m-0 text-[20px] font-semibold text-[#111]">{missing ? 'We couldn’t find this booking' : 'We couldn’t load your booking'}</h1>
        <p className="m-0 max-w-sm text-[13.5px] leading-relaxed text-[#57606a]">
          {missing
            ? 'The link may be incomplete. Please open it again from your confirmation email, or book a new time.'
            : 'This is usually temporary. Please reload the page in a moment.'}
        </p>
        <div className="mt-2">{missing ? bookAgain : <button type="button" onClick={() => window.location.reload()} className={secondaryBtnCls}><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />Reload</button>}</div>
      </div>
    );
  }

  const { booking } = load;
  const cancelled = booking.status === 'cancelled';
  const past = Date.parse(booking.start) <= now;
  const slots = availability.status === 'ready' ? availability.data.slots : [];

  return (
    <div className={card}>
      <div className="border-b border-[#eef0f3] bg-[#fafbfc] px-5 py-4 sm:px-7">
        <p className="m-0 text-[12px] font-medium uppercase tracking-[0.14em] text-[#6b7280]">Your consultation</p>
        <h1 className="m-0 mt-1 text-[21px] font-semibold tracking-tight text-[#111]">
          {cancelled ? 'This booking is cancelled' : past ? 'This consultation has passed' : view === 'reschedule' ? 'Pick a new time' : view === 'cancel' ? 'Cancel this consultation?' : `Hi ${booking.firstName}, here is your booking`}
        </h1>
      </div>

      <div className="px-5 pb-6 pt-5 sm:px-7 sm:pb-7">
        {notice && view === 'details' && (
          <p role="status" className="mb-4 flex items-start gap-2 rounded-lg border border-[#b7dfc3] bg-[#f0faf3] px-3.5 py-2.5 text-[13px] text-[#1a7f37]">
            <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{notice}
          </p>
        )}

        <dl className={`divide-y divide-[#eef0f3] rounded-xl border border-[#e1e4e8] text-[13.5px] ${cancelled ? 'opacity-60' : ''}`}>
          {[
            ['Date', formatDay(booking.start, timeZone)],
            ['Time', `${formatTime(booking.start, timeZone)} – ${formatTime(booking.end, timeZone)} · ${timeZoneLabel(timeZone, booking.start)}`],
            ['Topic', serviceLabel(booking.service)],
          ].map(([term, value]) => (
            <div key={term} className="flex gap-4 px-4 py-2.5">
              <dt className="w-14 shrink-0 text-[#6e7781]">{term}</dt>
              <dd className={`m-0 font-medium text-[#1f2328] ${cancelled && term !== 'Topic' ? 'line-through' : ''}`}>{value}</dd>
            </div>
          ))}
          {!cancelled && (
            <div className="flex gap-4 px-4 py-2.5">
              <dt className="w-14 shrink-0 text-[#6e7781]">Where</dt>
              <dd className="m-0 flex items-center gap-1.5 font-medium text-[#1f2328]">
                <Video className="h-4 w-4 text-[#1e4fd6]" aria-hidden="true" />
                {booking.joinUrl && !past
                  ? <a href={booking.joinUrl} target="_blank" rel="noopener noreferrer" className="text-[#1e4fd6] underline-offset-4 hover:underline">Join on Microsoft Teams</a>
                  : booking.status === 'pending' ? 'Microsoft Teams · invitation to follow' : 'Microsoft Teams'}
              </dd>
            </div>
          )}
        </dl>

        {error && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-[#ffcecb] bg-[#fff1f0] px-3.5 py-2.5 text-[13px] text-[#a40e26]">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{error}
          </p>
        )}

        {(cancelled || past) && <div className="mt-6">{bookAgain}</div>}

        {!cancelled && !past && view === 'details' && (
          <div className="mt-6 flex flex-wrap gap-2.5">
            <button type="button" onClick={() => { setError(null); setNotice(null); setView('reschedule'); }} className={primaryBtnCls}>Reschedule</button>
            <button type="button" onClick={() => { setError(null); setNotice(null); setView('cancel'); }} className={secondaryBtnCls}>Cancel booking</button>
          </div>
        )}

        {!cancelled && !past && view === 'reschedule' && (
          <div className="mt-6 border-t border-[#eef0f3] pt-5">
            <div className="min-h-[260px]">
              {(availability.status === 'loading' || availability.status === 'idle') && (
                <div className="flex min-h-[260px] items-center justify-center" aria-busy="true"><LoaderCircle className="h-6 w-6 animate-spin text-[#8c959f]" aria-label="Loading available times" /></div>
              )}
              {availability.status === 'error' && (
                <div role="alert" className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-center">
                  <p className="m-0 text-[14px] font-semibold text-[#1f2328]">We couldn’t load available times</p>
                  <button type="button" onClick={() => void reload()} className={secondaryBtnCls}><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />Try again</button>
                </div>
              )}
              {availability.status === 'ready' && slots.length === 0 && (
                <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 text-center">
                  <CalendarX className="h-6 w-6 text-[#8c959f]" aria-hidden="true" />
                  <p className="m-0 max-w-xs text-[13.5px] text-[#57606a]">No other times are free in the next few weeks. Email us at {Constants.MAIL} and we’ll find one.</p>
                </div>
              )}
              {availability.status === 'ready' && slots.length > 0 && (
                <SlotPicker slots={slots} durationMinutes={availability.data.durationMinutes} value={slot} onChange={setSlot} timeZone={timeZone} onTimeZoneChange={setTimeZone} />
              )}
            </div>
            <div className="mt-6 flex items-center justify-between gap-3">
              <button type="button" onClick={() => { setError(null); setView('details'); }} className={linkBtnCls}><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />Keep current time</button>
              <button type="button" disabled={!slot || busy} onClick={() => slot && void act('PATCH', { start: slot })} className={primaryBtnCls}>
                {busy ? <><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />Moving…</> : 'Confirm new time'}
              </button>
            </div>
          </div>
        )}

        {!cancelled && !past && view === 'cancel' && (
          <div className="mt-6">
            <p className="m-0 text-[13.5px] leading-relaxed text-[#57606a]">Your time slot will be released and the Teams meeting removed. You can book again whenever it suits you.</p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button type="button" disabled={busy} onClick={() => void act('DELETE')} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#cf222e] px-6 text-sm font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#cf222e] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-40">
                {busy ? <><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />Cancelling…</> : 'Yes, cancel it'}
              </button>
              <button type="button" disabled={busy} onClick={() => { setError(null); setView('details'); }} className={secondaryBtnCls}>Keep my booking</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
