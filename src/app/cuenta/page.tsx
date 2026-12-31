import type { Metadata } from "next";
import { AccountScreen } from "@/features/account/AccountScreen";
import { ProfileSection } from "@/features/account/ProfileSection";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().account.title, robots: { index: false } };

/** Cuenta: en celular, el menú; en lo demás, Perfil. */
export default function AccountPage() {
  return (
    <AccountScreen section="profile" hub>
      <ProfileSection returnTo="/cuenta" />
    </AccountScreen>
  );
}
