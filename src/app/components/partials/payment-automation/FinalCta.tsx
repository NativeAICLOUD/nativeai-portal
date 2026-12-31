import { CONTENT, type Lang } from "./content";
import { DemoButton, SalesButton } from "./Demo";
import styles from "./nativepay.module.css";

export default function FinalCta({ lang }: { lang: Lang }) {
  const t = CONTENT[lang];
  return (
    <section className={styles.final}>
      <div className={styles.wrap}>
        <h2>{t.finalTitle[0]} <br />{t.finalTitle[1]}</h2>
        <p>{t.finalText}</p>
        <div className={styles.actions}>
          <DemoButton>{t.demo}</DemoButton>
          <SalesButton look="grey">{t.book}</SalesButton>
        </div>
      </div>
    </section>
  );
}
