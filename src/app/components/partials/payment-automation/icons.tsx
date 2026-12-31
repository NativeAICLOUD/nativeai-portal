import styles from "./nativepay.module.css";

const PATHS = {
  check: <><path d="m4 12 5 5 11-11"/></>,
  invoice: <><path d="m6 2 2 2 2-2 2 2 2-2 2 2 2-2h1v20l-3-2-2 2-2-2-2 2-2-2-3 2V2Z"/><path d="M9 9h6m-6 4h4"/></>,
  link: <><path d="m10 13 4-4m-2-3 2-2a4.95 4.95 0 1 1 7 7l-4 4a5 5 0 0 1-7 0M7 9l-4 4a4.95 4.95 0 0 0 7 7l2-2"/></>,
  shield: <><path d="m12 2 8 3v6c0 5.8-5 9.3-8 11-3-1.7-8-5.2-8-11V5Z"/><path d="m8.5 11.5 2.5 2.3 4.5-4.5"/></>,
  close: <><path d="m5 5 14 14M5 19 19 5"/></>,
  plus: <><path d="M12 4v16M4 12h16"/></>,
  house: <><path d="M2 21h20M4 21V6l10-4v19M14 9h6v12M7.5 9h.3M11 8h.2M7.5 13h.3m3.2-1h.2M7.5 17h.3m3.2-1h.2M17 13h.2M17 17h.2"/></>,
  city: <><path d="m2 8 10-6 10 6H2Zm1 11h18M2 22h20M5 11v5m4.5-5v5m5-5v5m4.5-5v5"/></>,
  group: <><circle cx="12" cy="7.2" r="3.5"/><path d="M5.7 21v-1.7A5.3 5.3 0 0 1 11 14h2a5.3 5.3 0 0 1 5.3 5.3V21M18 5.8c3.2 1 3.2 5.1-.1 6.3M6 5.8c-3.2 1-3.2 5.1.1 6.3M1.5 19v-1a4 4 0 0 1 2.4-3.5M22.5 19v-1a4 4 0 0 0-2.4-3.5"/></>,
  clock: <><circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/></>,
  repeat: <><path d="M2.8 4.6v6h6M3.1 10.4a9.1 9.1 0 1 1 .7 5.2"/></>,
  copy: <><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5c0-1.4-1-2-2.2-2H5a2 2 0 0 0-2 2v8c0 1.2.6 2 2 2"/></>,
  wallet: <><path d="M3 8V6a2 2 0 0 1 2-2h13v4M3 8h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM21 12h-5v4h5"/></>,
  mail: <><rect x="2" y="4.8" width="20" height="14.4" rx="3"/><path d="m3 6 9 7 9-7"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 14h.3m4.7 0h.3m4.7 0h.3M7 17h.3m4.7 0h.3"/></>,
  qr: <><rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><path d="M14 14h3v3h4m0-3v.2M14 17v4h3m4 0h-.3M6.5 6.5h.05m11 0h.05m-11.1 11h.05"/></>,
  chart: <><path d="M3.5 4v14.5a2 2 0 0 0 2 2H21M8 15v-4m5 4V5m5 10V8"/></>,
  tracked: <><path d="M11.5 21H5a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 5 3h11a1.5 1.5 0 0 1 1.5 1.5v5M7 7h7M7 11h4"/><circle cx="17" cy="16.7" r="5"/><path d="m14.9 16.8 1.5 1.4 2.6-3"/></>,
  drop: <><path d="M12 2C8 8 5 10 5 14a7 7 0 0 0 14 0c0-4-3-6-7-12ZM9 14a3 3 0 0 0 3 3"/></>,
  moon: <><path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.7 8.7 0 1 0 10.7 10.7Z"/></>,
  sun: <><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.4m0 15.2V22M2 12h2.4m15.2 0H22M4.9 4.9l1.7 1.7m10.8 10.8 1.7 1.7m0-14.2-1.7 1.7M6.6 17.4l-1.7 1.7"/></>,
  faq: <><path d="M12 3v17M5 13l7 7 7-7"/></>,
  film: <><circle cx="12" cy="12" r="9.5"/><path d="M10 8.5v7l5.5-3.5z" fill="currentColor" strokeWidth="1.1"/></>,
};

export type IconName = keyof typeof PATHS;

export default function Icon({ name }: { name: IconName }) {
  return (
    <svg aria-hidden="true" className={`${styles.icon} ${name === "film" ? styles.film : ""}`} viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round" strokeLinecap="round">
      {PATHS[name]}
    </svg>
  );
}
