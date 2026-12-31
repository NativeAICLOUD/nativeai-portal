import Image from "next/image";
import Link from "next/link";
import Logo from "@/app/components/ui/Logo";
import { CONTENT, LANGS, langPath, type Lang } from "./content";
import { DemoButton, PaymentNotice, SalesButton } from "./Demo";
import { ThemeToggle } from "./Theme";
import styles from "./nativepay.module.css";

const LANG_NAMES: Record<Lang, string> = { en: "English", mk: "Македонски", sq: "Shqip" };
const SHORT: Record<Lang, string> = { en: "EN", mk: "MK", sq: "SQ" };
const ANCHORS = ["how", "sectors", "pricing", "faq"];

/* The only bar on this page: it replaces the site header (hidden in the CSS module). */
function ProductBar({ lang }: { lang: Lang }) {
  const t = CONTENT[lang];
  return (
    <header className={styles.topbar}>
    <div className={`${styles.mast} ${styles.wrap}`}>
      <div className={styles.lockup}>
        <Logo animated={false} className={styles.siteLogo} />
        <span className={styles.brand}>NativePay</span>
      </div>
      <nav className={styles.nav} aria-label="NativePay">
        {t.nav.map((label, i) => <a key={ANCHORS[i]} href={`#${ANCHORS[i]}`}>{label}</a>)}
      </nav>
      <div className={styles.tools}>
        <nav className={styles.languageNav} aria-label={t.choose}>
          {LANGS.map((code) => <Link key={code} href={langPath(code)} hrefLang={code} lang={code} aria-label={LANG_NAMES[code]} aria-current={code === lang ? "page" : undefined}>{SHORT[code]}</Link>)}
        </nav>
        <ThemeToggle label={t.dark} />
        <SalesButton look="black">{t.book}</SalesButton>
      </div>
    </div>
    </header>
  );
}

export default function Hero({ lang }: { lang: Lang }) {
  const t = CONTENT[lang];
  return (
    <>
      <ProductBar lang={lang} />
      <section className={`${styles.wrap} ${styles.intro}`}>
        <div className={styles.introCopy}>
          <h1>{t.headline[0]} <br />{t.headline[1]} <br />{t.headline[2]}<span>.</span></h1>
          <p className={styles.lead}>{t.lead}</p>
          <div className={styles.actions}>
            <DemoButton>{t.demo}</DemoButton>
            <a className={`${styles.btn} ${styles.light}`} href="#how">{t.how}</a>
          </div>
        </div>
        <div className={styles.heroArt}>
          <Image className={styles.owner} src="/img/nativepay/hero.webp" alt="" width={1254} height={1254} preload sizes="(min-width: 821px) 50vw, 90vw" />
          <PaymentNotice lang={lang} />
        </div>
      </section>
    </>
  );
}
