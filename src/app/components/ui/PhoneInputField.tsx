'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

/* Phone field with a searchable country-code picker — moved out of the schedule-call form so the booking wizard can share it. */

/* ── Country codes ── */
type Country = { code: string; dial: string; name: string; flag: string };
const COUNTRIES: Country[] = [
  { code: 'CH', dial: '+41',  name: 'Switzerland',      flag: '🇨🇭' },
  { code: 'DE', dial: '+49',  name: 'Germany',           flag: '🇩🇪' },
  { code: 'AT', dial: '+43',  name: 'Austria',           flag: '🇦🇹' },
  { code: 'FR', dial: '+33',  name: 'France',            flag: '🇫🇷' },
  { code: 'IT', dial: '+39',  name: 'Italy',             flag: '🇮🇹' },
  { code: 'GB', dial: '+44',  name: 'United Kingdom',    flag: '🇬🇧' },
  { code: 'US', dial: '+1',   name: 'United States',     flag: '🇺🇸' },
  { code: 'CA', dial: '+1',   name: 'Canada',            flag: '🇨🇦' },
  { code: 'NL', dial: '+31',  name: 'Netherlands',       flag: '🇳🇱' },
  { code: 'BE', dial: '+32',  name: 'Belgium',           flag: '🇧🇪' },
  { code: 'SE', dial: '+46',  name: 'Sweden',            flag: '🇸🇪' },
  { code: 'NO', dial: '+47',  name: 'Norway',            flag: '🇳🇴' },
  { code: 'DK', dial: '+45',  name: 'Denmark',           flag: '🇩🇰' },
  { code: 'FI', dial: '+358', name: 'Finland',           flag: '🇫🇮' },
  { code: 'ES', dial: '+34',  name: 'Spain',             flag: '🇪🇸' },
  { code: 'PT', dial: '+351', name: 'Portugal',          flag: '🇵🇹' },
  { code: 'PL', dial: '+48',  name: 'Poland',            flag: '🇵🇱' },
  { code: 'CZ', dial: '+420', name: 'Czech Republic',    flag: '🇨🇿' },
  { code: 'SK', dial: '+421', name: 'Slovakia',          flag: '🇸🇰' },
  { code: 'HU', dial: '+36',  name: 'Hungary',           flag: '🇭🇺' },
  { code: 'RO', dial: '+40',  name: 'Romania',           flag: '🇷🇴' },
  { code: 'AL', dial: '+355', name: 'Albania',           flag: '🇦🇱' },
  { code: 'XK', dial: '+383', name: 'Kosovo',            flag: '🇽🇰' },
  { code: 'RS', dial: '+381', name: 'Serbia',            flag: '🇷🇸' },
  { code: 'HR', dial: '+385', name: 'Croatia',           flag: '🇭🇷' },
  { code: 'SI', dial: '+386', name: 'Slovenia',          flag: '🇸🇮' },
  { code: 'BA', dial: '+387', name: 'Bosnia',            flag: '🇧🇦' },
  { code: 'GR', dial: '+30',  name: 'Greece',            flag: '🇬🇷' },
  { code: 'TR', dial: '+90',  name: 'Turkey',            flag: '🇹🇷' },
  { code: 'IL', dial: '+972', name: 'Israel',            flag: '🇮🇱' },
  { code: 'AE', dial: '+971', name: 'UAE',               flag: '🇦🇪' },
  { code: 'SA', dial: '+966', name: 'Saudi Arabia',      flag: '🇸🇦' },
  { code: 'AU', dial: '+61',  name: 'Australia',         flag: '🇦🇺' },
  { code: 'NZ', dial: '+64',  name: 'New Zealand',       flag: '🇳🇿' },
  { code: 'IN', dial: '+91',  name: 'India',             flag: '🇮🇳' },
  { code: 'SG', dial: '+65',  name: 'Singapore',         flag: '🇸🇬' },
  { code: 'JP', dial: '+81',  name: 'Japan',             flag: '🇯🇵' },
  { code: 'KR', dial: '+82',  name: 'South Korea',       flag: '🇰🇷' },
  { code: 'CN', dial: '+86',  name: 'China',             flag: '🇨🇳' },
  { code: 'BR', dial: '+55',  name: 'Brazil',            flag: '🇧🇷' },
  { code: 'MX', dial: '+52',  name: 'Mexico',            flag: '🇲🇽' },
  { code: 'ZA', dial: '+27',  name: 'South Africa',      flag: '🇿🇦' },
];

function detectCountry(): Country {
  try {
    const lang = navigator.language || '';
    const regionCode = lang.split('-')[1]?.toUpperCase();
    if (regionCode) {
      const match = COUNTRIES.find(c => c.code === regionCode);
      if (match) return match;
    }
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz.includes('Zurich') || tz.includes('Geneva')) return COUNTRIES[0];
    if (tz.includes('Berlin') || tz.includes('Vienna')) return COUNTRIES.find(c => c.code === 'DE')!;
    if (tz.includes('London')) return COUNTRIES.find(c => c.code === 'GB')!;
    if (tz.includes('New_York') || tz.includes('Chicago') || tz.includes('Los_Angeles'))
      return COUNTRIES.find(c => c.code === 'US')!;
  } catch { /* ignore */ }
  return COUNTRIES[0];
}

/** Splits a stored "+41 79 123 45 67" back into country + national number. */
function parsePhone(value: string): { country: Country; number: string } | null {
  if (!value) return null;
  const country = [...COUNTRIES].sort((x, y) => y.dial.length - x.dial.length).find((c) => value.startsWith(`${c.dial} `));
  return country ? { country, number: value.slice(country.dial.length + 1) } : null;
}

export default function PhoneInputField({
  value, onChange, onBlur, className, id,
}: {
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  className?: string;
  id?: string;
}) {
  const [initial] = useState(() => parsePhone(value));
  const [country, setCountry] = useState<Country>(initial?.country ?? COUNTRIES[0]);
  const [number, setNumber] = useState(initial?.number ?? '');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (!initial) setCountry(detectCountry()); }, [initial]);

  useEffect(() => {
    onChange(number ? `${country.dial} ${number}` : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onChange is not stable across renders
  }, [country, number]);

  useEffect(() => {
    if (open) setTimeout(() => searchRef.current?.focus(), 50);
  }, [open]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false); setSearch('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = useMemo(() =>
    search.trim()
      ? COUNTRIES.filter(c =>
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.dial.includes(search) ||
          c.code.toLowerCase().includes(search.toLowerCase()))
      : COUNTRIES,
    [search]
  );

  return (
    <div className="relative flex" ref={dropdownRef}>

      {/* ── Country selector button — liquid glass ── */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 shrink-0 px-3 rounded-l-lg transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] focus-visible:border-[#0969da]"
        style={{
          minWidth: 84,
          background: open ? 'rgba(0,0,0,0.04)' : '#ffffff',
          border: '1px solid #d0d7de',
          borderRight: '1px solid #eeeeee',
          borderRadius: '8px 0 0 8px',
          transition: 'background 0.15s',
        }}
      >
        <span className="text-[17px] leading-none">{country.flag}</span>
        <span className="text-[12px] font-semibold text-[#6b7280] tabular-nums">{country.dial}</span>
        <svg
          width="9" height="9" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          className={`shrink-0 text-[#9ca3af] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* ── Number input ── */}
      <input
        id={id}
        type="tel"
        value={number}
        onChange={e => setNumber(e.target.value)}
        onBlur={onBlur}
        placeholder="79 123 45 67"
        className={className}
        style={{ borderTopLeftRadius: 0, borderBottomLeftRadius: 0, borderLeft: 'none', borderTopRightRadius: 8, borderBottomRightRadius: 8 }}
      />

      {/* ── Dropdown — Apple liquid glass ── */}
      {open && (
        <div
          className="absolute top-full left-0 z-50 mt-2 w-72 overflow-hidden"
          style={{
            background: 'rgba(255,255,255,0.72)',
            backdropFilter: 'blur(64px) saturate(200%) brightness(110%)',
            WebkitBackdropFilter: 'blur(64px) saturate(200%) brightness(110%)',
            border: '1px solid rgba(255,255,255,0.65)',
            borderRadius: 20,
            boxShadow:
              '0 0 0 0.5px rgba(255,255,255,0.20), ' +
              '0 24px 60px rgba(0,0,0,0.13), ' +
              '0 4px 12px rgba(0,0,0,0.07), ' +
              'inset 0 1.5px 0 rgba(255,255,255,0.90)',
          }}
        >
          {/* Search field */}
          <div className="p-2.5">
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-xl"
              style={{
                background: 'rgba(255,255,255,0.55)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                border: '1px solid rgba(255,255,255,0.60)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.80)',
              }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-[#c0bab3] shrink-0">
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <input
                ref={searchRef}
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Country or code…"
                className="flex-1 bg-transparent text-[13px] text-[#0a0e1a] placeholder:text-[#c0bab3] outline-none"
              />
              {search && (
                <button type="button" onClick={() => setSearch('')} className="text-[#c0bab3] hover:text-[#0a0e1a] transition-colors">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
                </button>
              )}
            </div>
          </div>

          {/* Divider */}
          <div style={{ height: 1, background: 'rgba(0,0,0,0.05)', margin: '0 12px' }} />

          {/* Country list */}
          <div className="max-h-52 overflow-y-auto py-1.5">
            {filtered.length === 0 ? (
              <p className="text-[12px] text-[#b8b2aa] text-center py-4">No results</p>
            ) : filtered.map(c => (
              <button
                key={`${c.code}-${c.dial}`}
                type="button"
                onClick={() => { setCountry(c); setOpen(false); setSearch(''); }}
                className="w-full flex items-center gap-3 px-3.5 py-2 text-left transition-all duration-100"
                style={{
                  background: c.code === country.code
                    ? 'rgba(37,99,235,0.12)'
                    : 'transparent',
                }}
                onMouseEnter={e => {
                  if (c.code !== country.code)
                    (e.currentTarget as HTMLElement).style.background = 'rgba(0,0,0,0.04)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.background =
                    c.code === country.code ? 'rgba(37,99,235,0.12)' : 'transparent';
                }}
              >
                <span className="text-[17px] leading-none">{c.flag}</span>
                <span className="flex-1 text-[13px] text-[#0a0e1a] font-medium">{c.name}</span>
                <span
                  className="text-[11px] tabular-nums px-1.5 py-0.5 rounded-md"
                  style={{
                    color: c.code === country.code ? '#c4743c' : '#b8b2aa',
                    background: c.code === country.code ? 'rgba(37,99,235,0.15)' : 'transparent',
                  }}
                >
                  {c.dial}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
