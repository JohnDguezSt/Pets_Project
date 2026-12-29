"use client";

import { useEffect } from "react";
import { applySky, skyAt } from "./sky";

const MINUTE = 60_000;

/**
 * Mueve el cielo una vez por minuto mientras la pantalla está a la vista (y al volver a
 * la app) y le da su color a la barra del navegador, que en las demás pantallas es neutra.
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
      if (document.visibilityState !== "visible") return;
      applySky(skyAt(new Date()));
      paintBar();
      timer = setTimeout(update, MINUTE - (Date.now() % MINUTE));
    };
    // La combinación de la cuenta puede llegar después.
    const colors = new MutationObserver(paintBar);
    colors.observe(root, { attributeFilter: ["data-colors"] });
    document.addEventListener("visibilitychange", update);
    update();

    return () => {
      clearTimeout(timer);
      colors.disconnect();
      document.removeEventListener("visibilitychange", update);
      if (bar && neutral) bar.content = neutral;
    };
  }, []);
  return null;
}
