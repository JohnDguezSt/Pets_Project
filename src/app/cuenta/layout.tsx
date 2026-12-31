import { AccountFrame } from "@/features/account/AccountFrame";

/** Las secciones de Cuenta comparten el cielo, el encabezado y las pestañas: al pasar de una a otra solo cambia el contenido. */
export default function AccountLayout({ children }: LayoutProps<"/cuenta">) {
  return <AccountFrame>{children}</AccountFrame>;
}
