"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import Collapse from "./Collapse";
import { CONTENT, formatMoney, type Lang } from "./content";
import { useDemo } from "./Demo";
import Icon from "./icons";
import styles from "./nativepay.module.css";
import QrCode from "./QrCode";
import { SAMPLES } from "./samples";

const QUICK_ICONS = ["link", "qr", "tracked", "chart"] as const;
const INVOICE = SAMPLES[0];

type ScreenProps = { lang: Lang; step: number; paying: boolean; onPay: () => void; qrRef: RefObject<HTMLButtonElement | null> };

function Screen({ lang, step, paying, onPay, qrRef }: ScreenProps) {
  const t = CONTENT[lang];
  const { openDemo } = useDemo();
  const amount = formatMoney(INVOICE.amount, lang);

  if (step === 1) {
    return (
      <>
        <div className={styles.windowTop}>
          <span className={styles.brand}>NativePay</span>
          <span className={styles.sample}>{t.billLabel}</span>
        </div>
        <div className={styles.sheetBody}>
          <div className={styles.bill}>
            <div>{t.payee}<b>{t.company}</b></div>
            <div>{t.number}<b>{INVOICE.invoice}</b></div>
            <div>{t.due}<b>{t.when}</b></div>
          </div>
          <button type="button" className={`${styles.btn} ${styles.lime}`} aria-disabled={paying} onClick={onPay}>{paying ? t.working : `${t.sim} · ${amount}`}</button>
          <small className={styles.demoHint}>{t.money}</small>
        </div>
      </>
    );
  }

  const paid = step === 2;
  return (
    <>
      <div className={styles.windowTop}><div className={styles.ni}><Icon name="invoice" /> NativeInvoice</div><span className={styles.sample}>{t.sample}</span></div>
      <div className={styles.sheetBody}>
        <div className={styles.invHeader}><b>{t.number} {INVOICE.invoice}</b><span className={`${styles.status} ${paid ? styles.s2 : styles.s0}`}><Icon name={paid ? "check" : "clock"} />{t.status[step]}</span></div>
        {paid ? (
          <>
            <div className={styles.moneyRow}><div>{t.balance}<strong>{formatMoney(0, lang)}</strong></div><div>{t.amountPaid}<strong>{amount}</strong></div></div>
            <div className={styles.activity}>
              <strong>{t.activity}</strong>
              {t.timeline.map((entry, i) => <div key={entry}><span className={styles.trackMark}><Icon name="check" /></span> {entry}<time>09:4{i + 1}</time></div>)}
            </div>
          </>
        ) : (
          <>
            <div className={styles.request}>
              <div><small>{t.amount}</small><strong>{amount}</strong><span>{t.company}</span></div>
              <button ref={qrRef} type="button" className={styles.qrButton} aria-haspopup="dialog" aria-label={t.tryQR} onClick={() => openDemo()}><span className={styles.qr}><QrCode lang={lang} /></span><span className={styles.scan}>{t.scan}</span></button>
            </div>
            <button type="button" className={`${styles.btn} ${styles.black}`} aria-haspopup="dialog" onClick={() => openDemo()}><Icon name="link" />{t.fullDemo}</button>
          </>
        )}
      </div>
    </>
  );
}

/* The shortcut strip and the walkthrough share the selected step. */
export default function Workflow({ lang }: { lang: Lang }) {
  const t = CONTENT[lang];
  const [step, setStep] = useState(0);
  const [paying, setPaying] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const qrRef = useRef<HTMLButtonElement>(null);
  const [focusQr, setFocusQr] = useState(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!focusQr) return;
    qrRef.current?.scrollIntoView({ block: "center" });
    qrRef.current?.focus({ preventScroll: true });
  }, [focusQr]);

  const show = (next: number) => {
    clearTimeout(timer.current);
    setPaying(false);
    setStep(next);
  };
  // Simulated: a timer stands in for the bank, then the invoice side takes over.
  const pay = () => {
    if (paying) return;
    setPaying(true);
    timer.current = setTimeout(() => { setPaying(false); setStep(2); }, 1100);
  };

  return (
    <>
      <nav className={`${styles.shortcuts} ${styles.wrap}`} aria-label={t.nav[0]}>
        {t.quick.map((label, i) => (
          <a key={label} href={i === 3 ? "#month" : "#how"} onClick={(e) => {
            if (i === 3) return;
            show(i === 2 ? 2 : 0);
            if (i === 1) { e.preventDefault(); setFocusQr((n) => n + 1); }
          }}><span><Icon name={QUICK_ICONS[i]} /></span>{label}</a>
        ))}
      </nav>
      <section id="how" className={`${styles.flow} ${styles.wrap}`}>
        <div>
          <h2>{t.stepsTitle}</h2>
          <div className={styles.steps}>
            {t.steps.map(([title, body], i) => (
              <div key={title} className={styles.step}>
                <button type="button" aria-expanded={step === i} aria-controls={`np-step-${i}`} onClick={() => show(i)}><span>{title}</span><Icon name="plus" /></button>
                <Collapse id={`np-step-${i}`} open={step === i}><p>{body}</p></Collapse>
              </div>
            ))}
          </div>
        </div>
        <div className={styles.ledgerBack}>
          <div className={styles.dashboard}><div key={step} className={styles.swap}><Screen lang={lang} step={step} paying={paying} onPay={pay} qrRef={qrRef} /></div></div>
          <p className={styles.srOnly} role="status">{paying ? t.working : step === 2 ? `${t.success}. ${t.balance}: ${formatMoney(0, lang)}` : ""}</p>
        </div>
      </section>
    </>
  );
}
