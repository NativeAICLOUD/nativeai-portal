"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Constants } from "@/Constants";
import { CONTENT, formatMoney, type Lang } from "./content";
import Icon from "./icons";
import styles from "./nativepay.module.css";
import { parseInput } from "./calculate";
import { SAMPLES } from "./samples";

type OpenDialog = { type: "demo"; example: number } | { type: "sales"; quote: boolean };
type Demo = {
  openDemo: (example?: number) => void;
  openSales: (quote: boolean) => void;
  /* Chosen industry, null until the visitor picks one. The request form starts from it. */
  sector: number | null;
  setSector: (sector: number) => void;
};
const DemoContext = createContext<Demo | null>(null);

export function useDemo() {
  const demo = useContext(DemoContext);
  if (!demo) throw new Error("useDemo needs a DemoProvider");
  return demo;
}

export function DemoProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const [current, setCurrent] = useState<OpenDialog | null>(null);
  const [sector, setSector] = useState<number | null>(null);
  const openDemo = useCallback((example = 0) => setCurrent({ type: "demo", example }), []);
  const openSales = useCallback((quote: boolean) => setCurrent({ type: "sales", quote }), []);
  const value = useMemo(() => ({ openDemo, openSales, sector, setSector }), [openDemo, openSales, sector]);

  // The QR codes on this page point at #demo.
  useEffect(() => {
    const check = () => { if (window.location.hash === "#demo") openDemo(); };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [openDemo]);

  const onClosed = () => {
    setCurrent(null);
    // Drop the hash so that following the link again reopens the demo.
    if (window.location.hash === "#demo") window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  };

  /* The site's page-transition library freezes the page for about 4 seconds on every
     "#" link (it waits for a route change that never comes), so links within this page
     scroll from here. Without JavaScript they still work as plain links. */
  const onLinkClick = (e: MouseEvent<HTMLElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const hash = (e.target as Element).closest('a[href^="#"]')?.getAttribute("href");
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (!hash || !target) return;
    e.preventDefault();
    window.history.replaceState(window.history.state, "", hash);
    target.scrollIntoView();
    // Keyboard users continue from the section they jumped to.
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  };

  return (
    <DemoContext.Provider value={value}>
      <main onClick={onLinkClick}>{children}</main>
      {current?.type === "demo" && <PaymentDialog lang={lang} example={current.example} onClosed={onClosed} onBook={() => openSales(false)} />}
      {current?.type === "sales" && <SalesDialog lang={lang} quote={current.quote} sector={sector} onClosed={onClosed} />}
    </DemoContext.Provider>
  );
}

/* Native modal: the browser supplies the focus trap, Escape and the inert page behind it. */
function Modal({ lang, className = "", title, intro, onClosed, children }: { lang: Lang; className?: string; title: string; intro: string; onClosed: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    titleRef.current?.focus({ preventScroll: true });
    return () => {
      dialog?.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const onBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target !== e.currentTarget) return;
    const box = e.currentTarget.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) onClosed();
  };

  return (
    <dialog ref={ref} className={`${styles.dialog} ${className}`} aria-labelledby="np-dialog-title" onCancel={(e) => { e.preventDefault(); onClosed(); }} onClick={onBackdrop}>
      <button type="button" className={styles.close} aria-label={CONTENT[lang].close} onClick={onClosed}><Icon name="close" /></button>
      <div className={styles.dialogIntro}><h2 id="np-dialog-title" ref={titleRef} className={styles.dialogTitle} tabIndex={-1}>{title}</h2><p>{intro}</p></div>
      {children}
    </dialog>
  );
}

const STATUS_CLASS = [styles.s0, styles.s1, styles.s2];

/* The payment is simulated with a timer. No request leaves the browser. */
function PaymentDialog({ lang, example, onClosed, onBook }: { lang: Lang; example: number; onClosed: () => void; onBook: () => void }) {
  const t = CONTENT[lang];
  const bill = SAMPLES[example];
  const [phase, setPhase] = useState<0 | 1 | 2>(0);
  const [replayed, setReplayed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const pay = () => {
    if (phase !== 0) return;
    setPhase(1);
    timer.current = setTimeout(() => setPhase(2), 1100);
  };
  const restart = () => { setPhase(0); setReplayed(false); };
  const done = phase === 2;

  return (
    <Modal lang={lang} title={t.demoTitle} intro={t.demoLine} onClosed={onClosed}>
      <div className={styles.panels}>
        <div className={styles.payPane}>
          <div className={styles.paneTitle}><Icon name="invoice" />{t.payer}</div>
          <div className={styles.invId}>{t.sampleNames[example]} · {bill.invoice}</div>
          <strong className={styles.paneAmount}>{formatMoney(bill.amount, lang)}</strong>
          <p>{t.cases[example]}</p>
          <div className={styles.payAction}>
            {done
              ? <div className={`${styles.win} ${styles.swap}`}><Icon name="check" /> {t.success}</div>
              : <button type="button" className={`${styles.btn} ${styles.lime}`} aria-disabled={phase === 1} onClick={pay}>{phase === 1 ? t.working : t.sim}</button>}
          </div>
        </div>
        <div className={styles.recordPane}>
          <div className={styles.paneTitle}><Icon name="wallet" />{t.ledger}</div>
          <div className={styles.invId}>NativeInvoice · {bill.invoice}</div>
          <div className={styles.record}>
            <span className={`${styles.status} ${STATUS_CLASS[phase]}`}><Icon name={done ? "check" : "clock"} /> {t.status[phase]}</span>
            <div><span>{t.balance}</span><strong key={String(done)} className={styles.swap}>{formatMoney(done ? 0 : bill.amount, lang)}</strong></div>
            <div><span>{t.receipt}</span><strong>{done ? 1 : 0}</strong></div>
          </div>
        </div>
      </div>
      <div className={styles.note} role="status"><Icon name={done ? "check" : "shield"} /> {done ? (replayed ? t.replayed : t.oneReceipt) : phase === 1 ? t.working : t.money}</div>
      {done && (
        <div className={`${styles.options} ${styles.swap}`}>
          <button type="button" className={styles.textBtn} onClick={restart}><Icon name="repeat" /> {t.tryAgain}</button>
          <button type="button" className={`${styles.btn} ${styles.outline}`} onClick={() => setReplayed(true)}>{t.replay}</button>
          <button type="button" className={`${styles.btn} ${styles.black}`} onClick={onBook}>{t.book}</button>
        </div>
      )}
    </Modal>
  );
}

/* Prepares an email in the visitor's own mail app. Nothing is sent from here. */
function SalesDialog({ lang, quote, sector, onClosed }: { lang: Lang; quote: boolean; sector: number | null; onClosed: () => void }) {
  const t = CONTENT[lang];
  const choices = [...t.industries, t.other];
  const [choice, setChoice] = useState(sector ?? choices.length - 1);
  const [volume, setVolume] = useState("500");
  const [copied, setCopied] = useState(false);
  const [showText, setShowText] = useState(false);
  const valid = parseInput(volume) !== null;
  const body = `${quote ? t.quoteMsg : t.salesMsg}\n\n${t.sectorLabel} – ${choices[choice]}\n${t.volume} – ${volume}\n\n${t.signoff}`;
  const subject = `NativePay · ${quote ? t.quote : t.book} · ${choices[choice]}`;
  const href = `mailto:${Constants.MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
    } catch {
      setShowText(true);
    }
  };

  return (
    <Modal lang={lang} className={styles.salesBox} title={quote ? t.quote : t.sales} intro={t.salesDesc} onClosed={onClosed}>
      <div className={styles.salesForm}>
        <label>{t.sectorLabel}
          <select value={choice} onChange={(e) => { setChoice(Number(e.target.value)); setCopied(false); }}>
            {choices.map((label, i) => <option key={label} value={i}>{label}</option>)}
          </select>
        </label>
        <label>{t.volume}
          <input type="number" inputMode="numeric" min={1} max={1_000_000} required value={volume} aria-invalid={!valid} aria-describedby="np-sales-hint" onChange={(e) => { setVolume(e.target.value); setCopied(false); }} />
        </label>
      </div>
      <div className={styles.salesButtons}>
        <a className={`${styles.btn} ${styles.lime}`} href={valid ? href : undefined} role="link" aria-disabled={!valid}><Icon name="mail" />{t.draft}</a>
        <button type="button" className={styles.textBtn} disabled={!valid} onClick={copy}><Icon name={copied ? "check" : "copy"} />{copied ? t.copied : t.copy}</button>
      </div>
      <p id="np-sales-hint" className={styles.hint} role="status">{valid ? t.emailHint : t.invalid}</p>
      {showText && <textarea className={styles.fallback} readOnly rows={6} aria-label={t.copy} value={body} onFocus={(e) => e.currentTarget.select()} />}
      <div className={styles.contactOptions}>
        <a className={styles.textBtn} href={`mailto:${Constants.MAIL}`}>{Constants.MAIL}</a>
        <a className={styles.textBtn} href={Constants.PAGES.SCHEDULE_CALL}><Icon name="calendar" />{t.time}</a>
      </div>
    </Modal>
  );
}

const BUTTON_STYLE = { lime: styles.lime, black: styles.black, grey: styles.grey };

export function DemoButton({ look = "lime", children }: { look?: keyof typeof BUTTON_STYLE; children: ReactNode }) {
  const { openDemo } = useDemo();
  return <button type="button" aria-haspopup="dialog" className={`${styles.btn} ${BUTTON_STYLE[look]}`} onClick={() => openDemo()}><Icon name="film" />{children}</button>;
}

export function SalesButton({ look, quote = false, children }: { look: keyof typeof BUTTON_STYLE; quote?: boolean; children: ReactNode }) {
  const { openSales } = useDemo();
  return <button type="button" aria-haspopup="dialog" className={`${styles.btn} ${BUTTON_STYLE[look]}`} onClick={() => openSales(quote)}>{children}</button>;
}

/* The card over the hero photo. */
export function PaymentNotice({ lang }: { lang: Lang }) {
  const { openDemo } = useDemo();
  const t = CONTENT[lang];
  const amount = formatMoney(SAMPLES[0].amount, lang);
  return (
    <button type="button" aria-haspopup="dialog" className={styles.notification} aria-label={`${t.pitch} · ${amount}`} onClick={() => openDemo()}>
      <span className={styles.ok}><Icon name="check" /></span>
      <span className={styles.toastText}><b>{t.received}</b><small>{t.shortTest} · {t.number} {SAMPLES[0].invoice}</small></span>
      <strong>+{amount}</strong>
    </button>
  );
}
