import type { Metadata } from "next";
import { ButtonLink } from "@/design-system/primitives";
import { formatBytes } from "@/domain/documents/documents";
import { AccountCard, AccountScreen } from "@/features/account/AccountScreen";
import styles from "@/features/account/Account.module.css";
import { copySizes } from "@/features/account/copy/sizes";
import { CopyMaker } from "@/features/account/copy/CopyMaker";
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
  await requireUser("/cuenta/datos");
  const [counts, files] = await Promise.all([countMyData(), listMyFiles()]);
  const sizes = copySizes(files);
  const about = (bytes: number) => t.data.about(formatBytes(bytes));
  return (
    <>
      <AccountCard title={t.data.copyTitle}>
        <CopyMaker
          photos={counts.photos > 0 ? t.data.photosHint(counts.photos, about(sizes.photos)) : null}
          documents={counts.documents > 0 ? t.data.documentsHint(counts.documents, about(sizes.documents)) : null}
        />
      </AccountCard>
      <AccountCard title={t.data.deleteTitle}>
        <p className={styles.muted}>{t.data.deleteText}</p>
        <div className={styles.actions}>
          <ButtonLink href="/cuenta/datos/eliminar" variant="dangerOutline" block="mobile">
            {t.data.deleteLink}
          </ButtonLink>
        </div>
      </AccountCard>
    </>
  );
}
