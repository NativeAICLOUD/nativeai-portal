import Calculator from "./Calculator";
import type { Lang } from "./content";
import { DemoProvider } from "./Demo";
import Faq from "./Faq";
import FinalCta from "./FinalCta";
import { FONT_VARIABLES } from "./fonts";
import Hero from "./Hero";
import Industries from "./Industries";
import styles from "./nativepay.module.css";
import Pricing from "./Pricing";
import { ThemeScript } from "./Theme";
import Workflow from "./Workflow";

/* The root layout fixes <html lang="en">, so the language is set on this wrapper. */
export default function NativePayPage({ lang }: { lang: Lang }) {
  return (
    <div lang={lang} className={`${styles.np} ${FONT_VARIABLES}`} suppressHydrationWarning>
      <ThemeScript />
      <DemoProvider lang={lang}>
        <Hero lang={lang} />
        <Workflow lang={lang} />
        <Industries lang={lang} />
        <Calculator lang={lang} />
        <Pricing lang={lang} />
        <Faq lang={lang} />
        <FinalCta lang={lang} />
      </DemoProvider>
    </div>
  );
}
