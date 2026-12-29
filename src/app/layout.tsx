import type { Metadata, Viewport } from "next";
// Antes que cualquier componente: declara el orden de las capas de CSS.
import "@/design-system/styles/index.css";
import { Tooltips } from "@/design-system/primitives";
import { scrollbarScript } from "@/design-system/scrollbar";
import { skyScript } from "@/features/home/sky";
import { AppFrame } from "@/features/shell/AppFrame";
import { colorsScript } from "@/features/theme/apply";
import { motionScript } from "@/features/theme/motion";
import { getMessages, locale } from "@/i18n";
import { dmSans, quicksand } from "./fonts";

const t = getMessages();

export const metadata: Metadata = {
  title: {
    default: t.app.name,
    template: `%s · ${t.app.shortName}`,
  },
  description: t.app.description,
  applicationName: t.app.shortName,
  icons: { icon: "/icons/icon.svg" },
};

/*
 * Color de la barra del navegador. No puede leer variables CSS, así que
 * repite --color-surface-page (neutro). Un solo aspecto: sin tema oscuro.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light",
  themeColor: "#f5f5f3",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={locale} className={`${quicksand.variable} ${dmSans.variable}`} suppressHydrationWarning>
      <head>
        {/* Cambia <html> antes de pintar; por eso arriba se ignora esa diferencia. */}
        <script dangerouslySetInnerHTML={{ __html: colorsScript + motionScript + skyScript + scrollbarScript }} />
      </head>
      <body>
        <AppFrame>{children}</AppFrame>
        <Tooltips />
      </body>
    </html>
  );
}
