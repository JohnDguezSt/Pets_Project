import type { Metadata } from "next";
import { AccountBlock, AccountScreen, SoonTag } from "@/features/account/AccountScreen";
import styles from "@/features/account/Account.module.css";
import { OtherSessions } from "@/features/account/OtherSessions";
import { PasswordForm } from "@/features/account/PasswordForm";
import { getMessages } from "@/i18n";
import { requireUser } from "@/server/auth";

const t = getMessages().account;

export const metadata: Metadata = { title: t.sections.security.title, robots: { index: false } };

export default function SecurityPage() {
  return (
    <AccountScreen section="security">
      <Security />
    </AccountScreen>
  );
}

async function Security() {
  const user = await requireUser("/cuenta/seguridad");
  return (
    <>
      <AccountBlock tone="tint" icon="lock" title={t.security.passwordTitle}>
        <PasswordForm email={user.email} />
      </AccountBlock>
      <div className={styles.pair}>
        <AccountBlock tone="accent" icon="devices" title={t.security.sessionsTitle}>
          <p className={styles.muted}>{t.security.sessionsText}</p>
          <div className={styles.actions}>
            <OtherSessions />
          </div>
        </AccountBlock>
        <AccountBlock tone="white" icon="shieldCheck" title={t.security.twoStep}>
          <p className={styles.muted}>{t.security.twoStepHint}</p>
          <SoonTag />
        </AccountBlock>
      </div>
    </>
  );
}
