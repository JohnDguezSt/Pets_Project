"use client";

import { type ReactNode, useId, useState } from "react";
import { Icon } from "@/design-system/icons";
import styles from "./Phrase.module.css";

export type Extra = {
  key: string;
  /** «Agregar una nota». */
  label: string;
  /** Ya tiene algo o hay que corregirlo: empieza a la vista. */
  shown?: boolean;
  content: ReactNode;
};

/** Lo que no hace falta: un botón «+» por cada cosa, que la pone a la vista. `wide`: dentro de un cuadro, a todo el ancho. */
export function Extras({ items, wide = false }: { items: readonly Extra[]; wide?: boolean }) {
  const [open, setOpen] = useState<readonly string[]>([]);
  const id = useId();
  const isOpen = (item: Extra) => item.shown || open.includes(item.key);
  const rest = items.filter((item) => !isOpen(item));
  return (
    <>
      {items.map((item) => (
        <div
          key={item.key}
          id={`${id}${item.key}`}
          hidden={!isOpen(item)}
          className={`${styles.extra} enter`}
        >
          {item.content}
        </div>
      ))}
      {rest.length > 0 ? (
        <div className={styles.chips}>
          {rest.map((item) => (
            <button
              key={item.key}
              type="button"
              className={styles.more}
              data-wide={wide || undefined}
              onClick={() => {
                setOpen((list) => [...list, item.key]);
                requestAnimationFrame(() => document.getElementById(`${id}${item.key}`)?.querySelector<HTMLElement>("input:not([type=hidden]), textarea, button")?.focus());
              }}
            >
              <Icon name="plus" />
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
