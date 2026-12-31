import type { Metadata } from "next";
import { AccountCard, AccountScreen, InfoList } from "@/features/account/AccountScreen";
import styles from "@/features/account/Account.module.css";
import { OtherSessions } from "@/features/account/OtherSessions";
import { PasswordCard } from "@/features/account/PasswordCard";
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
      <AccountCard icon="lock" title={t.security.passwordTitle} info={t.security.note}>
        <PasswordCard email={user.email} />
      </AccountCard>
      <div className={styles.stack}>
        <AccountCard icon="devices" title={t.security.sessionsTitle}>
          <p className={styles.muted}>{t.security.sessionsText}</p>
          <div className={styles.actions}>
            <OtherSessions />
          </div>
        </AccountCard>
        <InfoList rows={[{ icon: "shieldCheck", title: t.security.twoStep, hint: t.security.twoStepHint, soon: true }]} />
      </div>
    </>
  );
}
