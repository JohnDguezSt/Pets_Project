import type { Metadata } from "next";
import { Suspense } from "react";
import styles from "@/features/account/Account.module.css";
import { uploadMyPhoto } from "@/features/account/actions";
import { PhotoForm } from "@/features/animals/PhotoForm";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { FormLoading } from "@/features/forms/FormLoading";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { requireUser } from "@/server/auth";

const t = getMessages().account;
const back = "/cuenta/perfil";

export const metadata: Metadata = { title: t.profile.photoTitle, robots: { index: false } };

/** Foto de la persona: el mismo editor que las mascotas, con la vista previa en círculo. */
export default function MyPhotoPage() {
  return (
    <AppShell current="account">
      <Suspense fallback={<FormLoading card />}>
        <MyPhoto />
      </Suspense>
    </AppShell>
  );
}

async function MyPhoto() {
  await requireUser("/cuenta/foto");
  return (
    <div className={styles.photoScreen}>
      <ScreenBar back={{ href: back, label: t.back }}>{t.profile.photoTitle}</ScreenBar>
      <PhotoForm upload={uploadMyPhoto} secondary={{ href: back, label: getMessages().ui.cancel }} previews={["round"]} />
    </div>
  );
}
