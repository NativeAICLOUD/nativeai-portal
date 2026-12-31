"use client";

import { useState } from "react";
import { calculate, EXAMPLE, MAX_INPUT, parseInput } from "./calculate";
import { CONTENT, formatMoney, formatNumber, type Lang } from "./content";
import Icon from "./icons";
import styles from "./nativepay.module.css";

const START = { invoices: String(EXAMPLE.invoices), amount: String(EXAMPLE.amount), share: EXAMPLE.share };

export default function Calculator({ lang }: { lang: Lang }) {
  const t = CONTENT[lang];
  const [form, setForm] = useState(START);
  const invoices = parseInput(form.invoices);
  const amount = parseInput(form.amount);
  const result = invoices !== null && amount !== null ? calculate({ invoices, amount, share: form.share }) : null;
  const number = { type: "number", inputMode: "numeric", required: true, min: 1, max: MAX_INPUT } as const;

  return (
    <section className={styles.overview} id="month">
      <div className={`${styles.wrap} ${styles.month}`}>
        <div>
          <div className={styles.eyebrow}><i />{t.monthTag}</div>
          <h2>{t.monthTitle}</h2>
          <p className={styles.desc}>{t.monthDesc}</p>
          <div className={styles.numbers}>
            <label>{t.volume}<input {...number} value={form.invoices} aria-invalid={invoices === null} onChange={(e) => setForm({ ...form, invoices: e.target.value })} /></label>
            <label>{t.average}<span className={styles.field}><input {...number} className={styles.unit} value={form.amount} aria-invalid={amount === null} onChange={(e) => setForm({ ...form, amount: e.target.value })} /><span>{t.currency}</span></span></label>
          </div>
          <label className={styles.ratio} htmlFor="np-share">{t.ratio} <strong>{form.share}%</strong></label>
          <input id="np-share" className={styles.slider} type="range" min={0} max={100} value={form.share} onChange={(e) => setForm({ ...form, share: Number(e.target.value) })} />
          {!result && <div className={styles.validation} role="alert">{t.invalid}</div>}
        </div>
        <div className={styles.results}>
          <div className={styles.demoLabel}>{t.monthly}<button type="button" className={styles.textBtn} onClick={() => setForm(START)}><Icon name="repeat" />{t.reset}</button></div>
          {result && (
            <div aria-live="polite">
              <div className={styles.bar} aria-hidden="true"><i className={result.paid === 0 || result.open === 0 ? styles.zero : ""} style={{ width: `${(result.paid / (result.paid + result.open)) * 100}%` }} /></div>
              <div className={styles.legend}><span>{t.paid} · {formatNumber(result.paid, lang)}</span><span>{t.open} · {formatNumber(result.open, lang)}</span></div>
              {([[t.invoiceTotal, result.invoiced], [t.collected, result.collected], [t.outstanding, result.outstanding]] as const).map(([label, value]) => (
                <div key={label} className={styles.resultLine}><span>{label}</span><strong>{formatMoney(value, lang)}</strong></div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
