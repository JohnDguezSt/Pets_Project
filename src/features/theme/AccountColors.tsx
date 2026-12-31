import { parseColorTheme } from "@/domain/account/color-themes";
import { getMyAccount } from "@/server/account";
import { getCurrentUser } from "@/server/auth";
import { ApplyColors } from "./ApplyColors";

/** Lee la combinación de la cuenta, y si quiere animaciones, y las aplica. Lee la sesión: va en <Suspense>. */
export async function AccountColors() {
  const user = await getCurrentUser();
  const account = user && (await getMyAccount(user.id));
  return user && account ? <ApplyColors person={user.id} theme={parseColorTheme(account.color_theme)} animations={account.show_animations} /> : null;
}
