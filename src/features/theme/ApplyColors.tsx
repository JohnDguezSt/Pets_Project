"use client";

import { useLayoutEffect } from "react";
import type { ColorTheme } from "@/domain/account/color-themes";
import { applyColors } from "./apply";

/** Pone en toda la página la combinación de colores de la cuenta. No dibuja nada. */
export function ApplyColors({ person, theme }: { person: string; theme: ColorTheme }) {
  useLayoutEffect(() => applyColors(person, theme), [person, theme]);
  return null;
}
