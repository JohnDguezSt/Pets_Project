import type { IconName } from "@/design-system/icons";

/** Las secciones de Cuenta, en su orden. Sus nombres, en `account.sections`. */
export const sections = [
  { key: "profile", href: "/cuenta/perfil", icon: "user" },
  { key: "security", href: "/cuenta/seguridad", icon: "lock" },
  { key: "look", href: "/cuenta/apariencia", icon: "palette" },
  { key: "notices", href: "/cuenta/avisos", icon: "bell" },
  { key: "data", href: "/cuenta/datos", icon: "shieldCheck" },
] as const satisfies readonly { key: string; href: string; icon: IconName }[];

export type AccountSection = (typeof sections)[number]["key"];
