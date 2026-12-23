import type { Metadata } from "next";
import { AccountScreen } from "@/features/account/AccountScreen";
import { ProfileSection } from "@/features/account/ProfileSection";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().account.title, robots: { index: false } };

/** Cuenta: en móvil, el menú; en escritorio, el menú y Perfil. */
export default function AccountPage() {
  return (
    <AccountScreen section="profile" menu>
      <ProfileSection returnTo="/cuenta" />
    </AccountScreen>
  );
}
