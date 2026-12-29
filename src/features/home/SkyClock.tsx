"use client";

import { useEffect } from "react";
import { skyAt, untilNextSky } from "./sky";

/**
 * Cambia el cielo a su hora mientras la pantalla está abierta (también al volver a la
 * app) y le da su color a la barra del navegador, que en las demás pantallas es neutra.
 */
export function SkyClock() {
  useEffect(() => {
    const root = document.documentElement;
    const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const neutral = bar?.content;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const paintBar = () => {
      // Sin caja, no se ve: el perfil en celular no lleva cielo, y Next conserva ocultas las páginas visitadas.
      const sky = [...document.querySelectorAll<HTMLElement>("[data-sky-top]")].find((top) => top.getClientRects().length > 0);
      if (bar && sky) bar.content = getComputedStyle(sky).backgroundColor;
    };
    const update = () => {
      clearTimeout(timer);
      const now = new Date();
      root.dataset.sky = skyAt(now.getHours());
      timer = setTimeout(update, untilNextSky(now));
    };
    // La combinación de la cuenta puede llegar después.
    const colors = new MutationObserver(paintBar);
    colors.observe(root, { attributeFilter: ["data-colors", "data-sky"] });
    const wake = () => document.visibilityState === "visible" && update();
    document.addEventListener("visibilitychange", wake);
    update();
    paintBar();

    return () => {
      clearTimeout(timer);
      colors.disconnect();
      document.removeEventListener("visibilitychange", wake);
      if (bar && neutral) bar.content = neutral;
    };
  }, []);
  return null;
}
