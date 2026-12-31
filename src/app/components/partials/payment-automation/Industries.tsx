"use client";

import { useRef, type KeyboardEvent } from "react";
import Image from "next/image";
import { CONTENT, type Lang } from "./content";
import { useDemo } from "./Demo";
import Icon from "./icons";
import styles from "./nativepay.module.css";
import { SAMPLES } from "./samples";

export default function Industries({ lang }: { lang: Lang }) {
  const t = CONTENT[lang];
  const { openDemo, sector, setSector } = useDemo();
  const selected = sector ?? 0;
  const labels = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent) => {
    const last = SAMPLES.length - 1;
    const next = { ArrowRight: selected === last ? 0 : selected + 1, ArrowLeft: selected === 0 ? last : selected - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setSector(next);
    labels.current[next]?.focus();
  };

  return (
    <section id="sectors" className={`${styles.wrap} ${styles.sectors}`}>
      <h2>{t.sectors}</h2>
      <div className={styles.industries} role="group" aria-label={t.galleryLabel} onKeyDown={onKeyDown}>
        {t.industries.map((name, i) => <button key={name} ref={(el) => { labels.current[i] = el; }} type="button" aria-pressed={selected === i} aria-controls={`np-story-${i}`} onClick={() => setSector(i)}>{name}</button>)}
      </div>
      <div className={styles.gallery}>
        {SAMPLES.map(({ id, icon, spot }, i) => {
          const active = selected === i;
          return (
            <article key={id} id={`np-story-${i}`} className={`${styles.story} ${active ? styles.active : ""}`}>
              <Image className={styles.shot} src={`/img/nativepay/${id}.webp`} alt="" fill unoptimized style={{ objectPosition: `${spot} 50%` }} />
              {/* Mouse and touch shortcut; the labels above do the same for keyboards and screen readers. */}
              <button type="button" className={styles.openStory} aria-hidden="true" tabIndex={-1} onClick={() => setSector(i)} />
              <div className={styles.storyBody} inert={!active}>
                <div><Icon name={icon} /><p>{t.sectorDesc[i]}</p></div>
                <div className={styles.storyBottom}><h3>{t.cases[i]}</h3><button type="button" className={styles.example} aria-haspopup="dialog" onClick={() => openDemo(i)}><Icon name="film" />{t.viewCase}</button></div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
