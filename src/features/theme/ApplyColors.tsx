"use client";

import { useLayoutEffect } from "react";
import type { ColorTheme } from "@/domain/account/color-themes";
import { applyColors } from "./apply";
import { applyMotion } from "./motion";

/** Pone en toda la página la combinación de colores de la cuenta, y la deja quieta si así lo eligió. No dibuja nada. */
export function ApplyColors({ person, theme, animations }: { person: string; theme: ColorTheme; animations: boolean | null }) {
  useLayoutEffect(() => applyColors(person, theme), [person, theme]);
  useLayoutEffect(() => applyMotion(person, animations), [person, animations]);
  return null;
}
