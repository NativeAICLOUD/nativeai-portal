import { CONTENT, type Lang } from "./content";
import { SalesButton } from "./Demo";
import styles from "./nativepay.module.css";

export default function Pricing({ lang }: { lang: Lang }) {
  const t = CONTENT[lang];
  return (
    <section id="pricing" className={`${styles.wrap} ${styles.pricing}`}>
      <div>
        <div className={styles.eyebrow}><i />{t.nav[2]}</div>
        <h2>{t.pricingTitle}</h2>
      </div>
      <div>
        <p className={styles.desc}>{t.pricingText}</p>
        <SalesButton look="black" quote>{t.quote}</SalesButton>
      </div>
    </section>
  );
}
