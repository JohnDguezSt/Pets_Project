"use client";

import { useId, useLayoutEffect, useOptimistic, useRef, useTransition } from "react";
import { ToastArea, useToast } from "@/design-system/patterns";
import { COLOR_THEMES, type ColorTheme } from "@/domain/account/color-themes";
import { setColorTheme } from "@/features/account/actions";
import { getMessages } from "@/i18n";
import { applyColors } from "./apply";
import styles from "./ColorPicker.module.css";
import { Landscape } from "./Landscape";

/**
 * Las combinaciones, cada una como un paisaje en un círculo: su colina y su
 * acento (maqueta limpia, 28 dic 2026). Al tocar una cambia toda la app, y la
 * muestra de arriba dice cómo queda «lo que sigue».
 */
export function ColorPicker({ person, saved }: { person: string; saved: ColorTheme }) {
  const t = getMessages().account.colors;
  const [current, setCurrent] = useOptimistic(saved);
  const [, run] = useTransition();
  const { toast, notify } = useToast();
  const id = useId();

  // El anillo se coloca sobre el círculo elegido; al cambiar, se desliza.
  const grid = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = grid.current;
    if (!box) return;
    const place = () => {
      const circle = box.querySelector<HTMLElement>('[aria-pressed="true"] > [data-circle]');
      if (!circle?.offsetWidth) return;
      // El botón, por su animación de entrada, puede ser la referencia del círculo: se suma hasta la cuadrícula.
      let [x, y] = [0, 0];
      for (let part: Element | null = circle; part instanceof HTMLElement && part !== box; part = part.offsetParent) {
        x += part.offsetLeft;
        y += part.offsetTop;
      }
      box.style.setProperty("--ring-x", `${x}px`);
      box.style.setProperty("--ring-y", `${y}px`);
      box.style.setProperty("--ring-size", `${circle.offsetWidth}px`);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(box);
    return () => observer.disconnect();
  }, [current]);

  const choose = (theme: ColorTheme) => {
    if (theme === current) return;
    applyColors(person, theme, true);
    run(async () => {
      setCurrent(theme);
      const error = await setColorTheme(theme).catch(() => getMessages().account.unexpected);
      if (!error) return;
      applyColors(person, saved, true);
      notify(error);
    });
  };

  return (
    <>
      <div className={styles.preview}>
        <p className={styles.previewText}>
          {t.preview}
          {/* Todos en el mismo lugar: el elegido aparece mientras el anterior se va. */}
          <b className={styles.names}>
            {COLOR_THEMES.map((theme) => (
              <span key={theme} data-on={theme === current || undefined} aria-hidden={theme === current ? undefined : true}>
                {t.names[theme]}
              </span>
            ))}
          </b>
        </p>
        <span className={styles.next}>{t.next}</span>
      </div>

      <div className={styles.choices}>
        <h2 id={`${id}title`} className="visuallyHidden">
          {t.title}
        </h2>
        <div ref={grid} role="group" aria-labelledby={`${id}title`} className={`${styles.grid} enterList`}>
          {COLOR_THEMES.map((theme) => (
            <button key={theme} type="button" data-colors={theme} aria-pressed={theme === current} className={styles.option} onClick={() => choose(theme)}>
              <span data-circle="" className={`${styles.circle} grain`} aria-hidden="true">
                <Landscape id={`${id}${theme}`} />
              </span>
              {t.names[theme]}
            </button>
          ))}
        </div>
        <p className={styles.text}>{t.text}</p>
      </div>
      <ToastArea toast={toast} />
    </>
  );
}
