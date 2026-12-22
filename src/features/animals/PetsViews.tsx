"use client";

import { type ReactNode, startTransition, useState } from "react";
import { Icon } from "@/design-system/icons";
import { SwapMotion } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import { type PetsView, rememberPetsView } from "./pets-view";
import styles from "./PetsViews.module.css";

const options = [
  { value: "mosaic", icon: "mosaic" },
  { value: "list", icon: "list" },
] as const;

/** Mosaico o lista de Mis mascotas: cambia en el mismo lugar y recuerda la elección en este dispositivo. */
export function PetsViews({
  initial,
  mosaic,
  list,
  action,
}: {
  initial: PetsView;
  mosaic: ReactNode;
  list: ReactNode;
  /** «Registrar mascota», a la derecha del selector. */
  action: ReactNode;
}) {
  const t = getMessages().myPets;
  const [view, setView] = useState(initial);

  const choose = (next: PetsView) => {
    startTransition(() => setView(next));
    rememberPetsView(next);
  };

  return (
    <>
      <div className={styles.toolbar}>
        <div role="group" aria-label={t.viewLabel} className={styles.switch} data-view={view}>
          {options.map(({ value, icon }) => (
            <button
              key={value}
              type="button"
              className={styles.option}
              aria-pressed={view === value}
              onClick={() => choose(value)}
            >
              <Icon name={icon} />
              {t.views[value]}
            </button>
          ))}
        </div>
        {action}
      </div>
      <SwapMotion key={view}>{view === "list" ? list : mosaic}</SwapMotion>
    </>
  );
}
