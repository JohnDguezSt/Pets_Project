import type { Metadata } from "next";
import { formatBytes } from "@/domain/documents/documents";
import { AccountCard, AccountScreen } from "@/features/account/AccountScreen";
import styles from "@/features/account/Account.module.css";
import { copySizes } from "@/features/account/copy/sizes";
import { CopyMaker } from "@/features/account/copy/CopyMaker";
import { DeleteAccount } from "@/features/account/DeleteForm";
import { getMessages } from "@/i18n";
import { requireUser } from "@/server/auth";
import { countMyData, listMyFiles } from "@/server/copy";

const t = getMessages().account;

export const metadata: Metadata = { title: t.sections.data.title, robots: { index: false } };

export default function DataPage() {
  return (
    <AccountScreen section="data">
      <Data />
    </AccountScreen>
  );
}

async function Data() {
  const user = await requireUser("/cuenta/datos");
  const [{ pets, past, photos, documents }, files] = await Promise.all([countMyData(), listMyFiles()]);
  const sizes = copySizes(files);
  const about = (bytes: number) => t.data.about(formatBytes(bytes));
  const lost = [
    t.deletion.profile,
    ...(pets > 0 ? [t.deletion.pets(pets, past), t.deletion.records] : []),
    ...(photos + documents > 0 ? [t.deletion.files(photos, documents)] : []),
  ];
  const counts = [
    [pets, t.data.pets(pets)],
    [photos, t.data.photoCount(photos)],
    [documents, t.data.documentCount(documents)],
  ] as const;
  return (
    <>
      <AccountCard icon="download" title={t.data.copyTitle} info={t.data.copyText}>
        <ul role="list" className={styles.counts}>
          {counts.map(([count, name]) => (
            <li key={name}>
              <b>{count}</b> {name}
            </li>
          ))}
        </ul>
        <CopyMaker photos={photos > 0 ? about(sizes.photos) : null} documents={documents > 0 ? about(sizes.documents) : null} />
      </AccountCard>
      <AccountCard icon="trash" title={t.data.deleteTitle}>
        <p className={styles.muted}>{t.data.deleteText}</p>
        <div className={styles.actions}>
          <DeleteAccount email={user.email} items={lost} />
        </div>
      </AccountCard>
    </>
  );
}
