"use client";

import { useOptimistic, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { ToastArea, useToast } from "@/design-system/patterns";
import { COLOR_THEMES, type ColorTheme } from "@/domain/account/color-themes";
import { setColorTheme } from "@/features/account/actions";
import { getMessages } from "@/i18n";
import { applyColors } from "./apply";
import styles from "./ColorPicker.module.css";

/** Las combinaciones, cada una pintada con sus propios colores. Al tocar una cambia toda la app. */
export function ColorPicker({ person, saved }: { person: string; saved: ColorTheme }) {
  const t = getMessages().account.colors;
  const [current, setCurrent] = useOptimistic(saved);
  const [, run] = useTransition();
  const { toast, notify } = useToast();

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
      <p className={styles.text}>{t.text}</p>
      <div role="group" aria-label={t.title} className={`${styles.grid} enterList`}>
        {COLOR_THEMES.map((theme) => (
          <button key={theme} type="button" data-colors={theme} aria-pressed={theme === current} className={styles.option} onClick={() => choose(theme)}>
            <span className={styles.sample} aria-hidden="true">
              <span data-part="menu" />
              <span data-part="panel" />
              <span data-part="accent" />
            </span>
            <span className={styles.name}>
              {t.names[theme]}
              <Icon name="circleCheck" className={styles.mark} />
            </span>
          </button>
        ))}
      </div>
      <ToastArea toast={toast} />
    </>
  );
}
