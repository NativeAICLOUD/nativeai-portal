'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Globe } from 'lucide-react';
import { dateKey, formatDay, formatTime, listTimeZones, timeZoneLabel } from './booking-client';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const pad = (n: number) => String(n).padStart(2, '0');
const monthName = (year: number, month: number) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(Date.UTC(year, month, 1));

type Props = {
  /** Free slot starts as ISO strings (UTC). */
  slots: string[];
  durationMinutes: number;
  value: string | null;
  onChange: (slot: string) => void;
  timeZone: string;
  onTimeZoneChange: (timeZone: string) => void;
};

/** Month calendar plus the free times of the chosen day, all shown in the visitor's time zone. */
export default function SlotPicker({ slots, durationMinutes, value, onChange, timeZone, onTimeZoneChange }: Props) {
  // Slots grouped by the calendar day they fall on for the visitor.
  const byDay = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const slot of slots) {
      const key = dateKey(slot, timeZone);
      const list = map.get(key);
      if (list) list.push(slot); else map.set(key, [slot]);
    }
    return map;
  }, [slots, timeZone]);

  const days = useMemo(() => [...byDay.keys()].sort(), [byDay]);
  const [now] = useState(() => Date.now());
  const todayKey = dateKey(now, timeZone);

  const [pickedDay, setPickedDay] = useState<string | null>(null);
  // An explicit pick wins, then the chosen slot's day, then the first day with a free time.
  const valueDay = value && slots.includes(value) ? dateKey(value, timeZone) : null;
  const day = (pickedDay && byDay.has(pickedDay) ? pickedDay : null) ?? valueDay ?? days[0] ?? null;

  const [monthOverride, setMonthOverride] = useState<string | null>(null); // YYYY-MM
  const month = monthOverride ?? (day ?? todayKey).slice(0, 7);
  const [year, monthIndex] = [Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1];
  const firstMonth = todayKey.slice(0, 7);
  const lastMonth = (days[days.length - 1] ?? todayKey).slice(0, 7);

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(year, monthIndex + delta, 1));
    setMonthOverride(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`);
  };

  // Monday-first grid: leading blanks, then the days of the month.
  const leading = (new Date(Date.UTC(year, monthIndex, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const times = day ? byDay.get(day) ?? [] : [];
  const zones = useMemo(() => listTimeZones(timeZone), [timeZone]);

  return (
    <div>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_172px]">
        {/* Calendar */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold text-[#1f2328]" aria-live="polite">{monthName(year, monthIndex)}</p>
            <div className="flex gap-1">
              {([[-1, 'Previous month', month <= firstMonth, ChevronLeft], [1, 'Next month', month >= lastMonth, ChevronRight]] as const).map(
                ([delta, label, disabled, Icon]) => (
                  <button
                    key={label}
                    type="button"
                    aria-label={label}
                    disabled={disabled}
                    onClick={() => shiftMonth(delta)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#57606a] transition-colors hover:bg-[#f3f4f6] hover:text-[#1f2328] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] disabled:pointer-events-none disabled:opacity-30"
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ),
              )}
            </div>
          </div>

          <div className="grid grid-cols-7 gap-y-1 text-center">
            {WEEKDAYS.map((w) => (
              <span key={w} className="pb-1 text-[11px] font-medium uppercase tracking-wide text-[#8c959f]">{w}</span>
            ))}
            {Array.from({ length: leading }, (_, i) => <span key={`blank-${i}`} />)}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const key = `${month}-${pad(i + 1)}`;
              const available = byDay.has(key);
              const selected = key === day;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={!available}
                  aria-pressed={selected}
                  aria-label={`${formatDay(`${key}T12:00:00Z`, 'UTC')}${available ? '' : ', no times available'}`}
                  onClick={() => setPickedDay(key)}
                  className={`relative mx-auto flex h-9 w-9 items-center justify-center rounded-full text-[13px] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] focus-visible:ring-offset-1 ${
                    selected
                      ? 'bg-[#111] font-semibold text-white'
                      : available
                        ? 'bg-[#EEF3FF] font-semibold text-[#1e4fd6] hover:bg-[#dbe5ff]'
                        : 'text-[#c3c8cf]'
                  }`}
                >
                  {i + 1}
                  {key === todayKey && <span className={`absolute bottom-1 h-1 w-1 rounded-full ${selected ? 'bg-white' : 'bg-[#8c959f]'}`} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Times of the chosen day */}
        <div className="sm:border-l sm:border-[#eef0f3] sm:pl-5">
          <p className="mb-3 text-sm font-semibold text-[#1f2328]">{day ? formatDay(`${day}T12:00:00Z`, 'UTC', 'short') : 'Pick a day'}</p>
          {times.length === 0 ? (
            <p className="text-[13px] leading-relaxed text-[#6e7781]">No free times on this day. Please choose another highlighted day.</p>
          ) : (
            <div role="group" aria-label="Available times" className="thin-scroll -mr-1 grid max-h-[244px] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-1">
              {times.map((slot) => {
                const selected = slot === value;
                return (
                  <button
                    key={slot}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange(slot)}
                    className={`h-9 rounded-lg border text-[13px] font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] ${
                      selected
                        ? 'border-[#111] bg-[#111] text-white'
                        : 'border-[#d0d7de] bg-white text-[#1f2328] hover:border-[#2563EB] hover:text-[#1e4fd6]'
                    }`}
                  >
                    {formatTime(slot, timeZone)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Time zone */}
      <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-[#eef0f3] pt-3 text-[12px] text-[#57606a]">
        <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <label htmlFor="booking-tz" className="shrink-0">{durationMinutes} min · times shown in</label>
        <select
          id="booking-tz"
          value={timeZone}
          onChange={(e) => onTimeZoneChange(e.target.value)}
          className="min-w-0 max-w-[230px] cursor-pointer rounded-md border border-transparent bg-transparent py-0.5 pl-1 pr-5 text-[12px] font-medium text-[#1f2328] outline-none hover:border-[#d0d7de] focus:border-[#0969da]"
        >
          {zones.map((z) => <option key={z} value={z}>{z === timeZone ? timeZoneLabel(z) : z.replace(/_/g, ' ')}</option>)}
        </select>
      </div>
    </div>
  );
}
