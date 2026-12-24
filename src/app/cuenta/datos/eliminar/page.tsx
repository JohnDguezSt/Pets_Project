import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { AccountCard, AccountScreen } from "@/features/account/AccountScreen";
import styles from "@/features/account/Account.module.css";
import { DeleteForm } from "@/features/account/DeleteForm";
import { getMessages } from "@/i18n";
import { requireUser } from "@/server/auth";
import { countMyData } from "@/server/copy";

const t = getMessages().account.deletion;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

export default function DeleteAccountPage() {
  return (
    <AccountScreen section="data" inner={{ title: t.title, back: { href: "/cuenta/datos", label: t.back } }}>
      <DeleteAccount />
    </AccountScreen>
  );
}

async function DeleteAccount() {
  const user = await requireUser("/cuenta/datos/eliminar");
  const { pets, past, photos, documents } = await countMyData();
  const items = [
    t.profile,
    ...(pets > 0 ? [t.pets(pets, past), t.records] : []),
    ...(photos + documents > 0 ? [t.files(photos, documents)] : []),
  ];
  return (
    <>
      <AccountCard title={t.whatTitle}>
        <ul role="list" className={styles.lost}>
          {items.map((item) => (
            <li key={item} className={styles.lostItem}>
              <Icon name="x" />
              {item}
            </li>
          ))}
        </ul>
        <div className={styles.note}>
          <Icon name="download" />
          <p>
            {t.keep} <Link href="/cuenta/datos">{t.keepLink}</Link>
          </p>
        </div>
      </AccountCard>
      <AccountCard>
        <DeleteForm email={user.email} />
      </AccountCard>
    </>
  );
}
