import type { ReactNode } from "react";
import styles from "./nativepay.module.css";

export default function Collapse({ id, open, children }: { id: string; open: boolean; children: ReactNode }) {
  return <div id={id} className={styles.collapse} data-open={open} inert={!open}><div>{children}</div></div>;
}
