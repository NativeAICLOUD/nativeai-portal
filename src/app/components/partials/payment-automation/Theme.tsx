"use client";

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import Icon from "./icons";
import styles from "./nativepay.module.css";

/* Light by default. The visitor's choice is kept on their device and only affects
   this page: it is set as data-theme on the .np wrapper. */
const KEY = "np_theme";
let chosen: boolean | null = null;
const listeners = new Set<() => void>();

function isDark() {
  if (chosen === null) {
    try { chosen = localStorage.getItem(KEY) === "dark"; } catch { chosen = false; }
  }
  return chosen;
}

function setDark(dark: boolean) {
  chosen = dark;
  try { localStorage.setItem(KEY, dark ? "dark" : "light"); } catch { /* storage blocked: lasts for this visit */ }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/* First child of the wrapper. Runs while the HTML is parsed, so dark mode never flashes white. */
export function ThemeScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("${KEY}")==="dark")document.currentScript.parentElement.dataset.theme="dark"}catch(e){}` }}
    />
  );
}

export function ThemeToggle({ label }: { label: string }) {
  const button = useRef<HTMLButtonElement>(null);
  const dark = useSyncExternalStore(subscribe, isDark, () => false);

  // Reads the stored choice directly: on the first render `dark` is still the server's value.
  useLayoutEffect(() => {
    const page = button.current?.closest<HTMLElement>(`.${styles.np}`);
    if (page) page.dataset.theme = isDark() ? "dark" : "light";
  }, [dark]);

  return (
    <button ref={button} type="button" className={styles.themeToggle} aria-label={label} title={label} aria-pressed={dark} onClick={() => setDark(!isDark())}>
      <span className={styles.moon}><Icon name="moon" /></span>
      <span className={styles.sun}><Icon name="sun" /></span>
    </button>
  );
}
