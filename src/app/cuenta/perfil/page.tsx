import type { Metadata } from "next";
import { AccountScreen } from "@/features/account/AccountScreen";
import { ProfileSection } from "@/features/account/ProfileSection";
import { getMessages } from "@/i18n";

const t = getMessages().account;

export const metadata: Metadata = { title: t.sections.profile.title, robots: { index: false } };

export default function ProfilePage() {
  return (
    <AccountScreen section="profile">
      <ProfileSection returnTo="/cuenta/perfil" />
    </AccountScreen>
  );
}
