"use client";

import { useState } from "react";
import Collapse from "./Collapse";
import { CONTENT, type Lang } from "./content";
import Icon from "./icons";
import styles from "./nativepay.module.css";

/* An answer written on two lines opens with a short figure, shown large. */
function Answer({ text }: { text: string }) {
  const [first, rest] = text.split("\n");
  return <p>{rest ? <><strong>{first}</strong>{rest}</> : first}</p>;
}

export default function Faq({ lang }: { lang: Lang }) {
  const t = CONTENT[lang];
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section id="faq" className={`${styles.wrap} ${styles.faq}`}>
      <h2>{t.faqHeading}</h2>
      <div>
        {t.faq.map(([question, answer], i) => (
          <div key={question} className={styles.faqItem} data-open={open === i}>
            <h3><button type="button" className={styles.faqQuestion} aria-expanded={open === i} aria-controls={`np-faq-${i}`} onClick={() => setOpen(open === i ? null : i)}>{question}<Icon name="faq" /></button></h3>
            <Collapse id={`np-faq-${i}`} open={open === i}><Answer text={answer} /></Collapse>
          </div>
        ))}
      </div>
    </section>
  );
}
