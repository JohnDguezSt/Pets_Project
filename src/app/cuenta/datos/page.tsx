import type { Metadata } from "next";
import { formatBytes } from "@/domain/documents/documents";
import { AccountBlock, AccountScreen } from "@/features/account/AccountScreen";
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
  return (
    <>
      <AccountBlock tone="tint" icon="download" title={t.data.copyTitle}>
        <CopyMaker
          photos={photos > 0 ? t.data.photosHint(photos, about(sizes.photos)) : null}
          documents={documents > 0 ? t.data.documentsHint(documents, about(sizes.documents)) : null}
        />
      </AccountBlock>
      <AccountBlock tone="white" icon="trash" title={t.data.deleteTitle}>
        <p className={styles.muted}>{t.data.deleteText}</p>
        <div className={styles.actions}>
          <DeleteAccount email={user.email} items={lost} />
        </div>
      </AccountBlock>
    </>
  );
}
