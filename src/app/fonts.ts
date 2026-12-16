import { Bricolage_Grotesque, Quicksand } from "next/font/google";

/*
 * Fuentes [PROVISIONAL] (R24-2), licencia SIL OFL 1.1. next/font las descarga
 * al compilar y las sirve desde nuestro dominio: el navegador no pide nada a
 * Google. Solo definen variables CSS; los tokens deciden dónde se usan.
 */
export const quicksand = Quicksand({
  subsets: ["latin", "latin-ext"],
  weight: "variable",
  display: "swap",
  variable: "--font-quicksand",
});

export const bricolage = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  weight: "variable",
  display: "swap",
  variable: "--font-bricolage",
});
