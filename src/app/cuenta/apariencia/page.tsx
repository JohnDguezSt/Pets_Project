import type { Metadata } from "next";
import { parseColorTheme } from "@/domain/account/color-themes";
import styles from "@/features/account/Account.module.css";
import { AccountCard, AccountScreen } from "@/features/account/AccountScreen";
import { ColorPicker } from "@/features/theme/ColorPicker";
import { MotionSwitch } from "@/features/theme/MotionSwitch";
import { getMessages } from "@/i18n";
import { getMyAccount } from "@/server/account";
import { requireUser } from "@/server/auth";

const t = getMessages().account;

export const metadata: Metadata = { title: t.sections.look.title, robots: { index: false } };

export default function LookPage() {
  return (
    <AccountScreen section="look">
      <Look />
    </AccountScreen>
  );
}

/** Cómo se ve toda la app: su combinación de colores y si se mueve. Se aplica al tocar y se guarda en la cuenta. */
async function Look() {
  const user = await requireUser("/cuenta/apariencia");
  const account = await getMyAccount(user.id);
  return (
    <>
      <section className={styles.card}>
        <ColorPicker person={user.id} saved={parseColorTheme(account?.color_theme)} />
      </section>
      <AccountCard icon="sparkles" title={t.motion.title} info={t.motion.info}>
        <MotionSwitch person={user.id} saved={account?.show_animations ?? null} />
      </AccountCard>
    </>
  );
}
