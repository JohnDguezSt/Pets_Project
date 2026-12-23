import type { Metadata } from "next";
import { Suspense } from "react";
import { Alert } from "@/design-system/patterns";
import { AccountScreen } from "@/features/account/AccountScreen";
import { ProfileSection } from "@/features/account/ProfileSection";
import { getMessages } from "@/i18n";

const t = getMessages().account;

export const metadata: Metadata = { title: t.sections.profile.title, robots: { index: false } };

export default function ProfilePage({ searchParams }: PageProps<"/cuenta/perfil">) {
  return (
    <AccountScreen section="profile">
      <Suspense>
        <Notice searchParams={searchParams} />
      </Suspense>
      <ProfileSection returnTo="/cuenta/perfil" />
    </AccountScreen>
  );
}

async function Notice({ searchParams }: Pick<PageProps<"/cuenta/perfil">, "searchParams">) {
  return (await searchParams).aviso === "foto" ? <Alert tone="success" title={t.profile.photoSaved} announce="polite" /> : null;
}
