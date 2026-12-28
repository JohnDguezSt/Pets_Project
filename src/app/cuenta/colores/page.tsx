import type { Metadata } from "next";
import { parseColorTheme } from "@/domain/account/color-themes";
import { AccountScreen } from "@/features/account/AccountScreen";
import { ColorPicker } from "@/features/theme/ColorPicker";
import { ColorsHill } from "@/features/theme/ColorsHill";
import { getMessages } from "@/i18n";
import { getMyAccount } from "@/server/account";
import { requireUser } from "@/server/auth";

const t = getMessages().account;

export const metadata: Metadata = { title: t.sections.colors.title, robots: { index: false } };

export default function ColorsPage() {
  return (
    <AccountScreen section="colors" plain backdrop={<ColorsHill />}>
      <Colors />
    </AccountScreen>
  );
}

/** Combinación de colores de toda la app: se aplica al tocarla y se guarda en la cuenta. */
async function Colors() {
  const user = await requireUser("/cuenta/colores");
  const account = await getMyAccount(user.id);
  return <ColorPicker person={user.id} saved={parseColorTheme(account?.color_theme)} />;
}
