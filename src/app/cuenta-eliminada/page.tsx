import type { Metadata } from "next";
import { ScreenMotion } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { ForgetFiles } from "@/features/account/ForgetFiles";
import { getMessages } from "@/i18n";
import styles from "./page.module.css";

const t = getMessages().account.deletion;

export const metadata: Metadata = { title: t.doneTitle, robots: { index: false } };

/** Final de «Eliminar tu cuenta»: ya no hay sesión ni datos. */
export default function AccountDeletedPage() {
  return (
    <ScreenMotion>
      <main className={styles.end}>
        <h1 className={styles.title}>{t.doneTitle}</h1>
        <p className={styles.text}>{t.doneText}</p>
        <ButtonLink href="/">{t.doneAction}</ButtonLink>
        <ForgetFiles />
      </main>
    </ScreenMotion>
  );
}
