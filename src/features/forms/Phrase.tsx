"use client";

import { Fragment, type ReactNode, useId, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import styles from "./Phrase.module.css";

export type PhrasePart = {
  key: string;
  icon: IconName;
  /** Lo elegido, como se lee en la frase; sin elegir, qué falta: «¿cuándo?». */
  text: string;
  /** Qué se elige aquí, para quien no ve la frase: «Vacuna». */
  label: string;
  /** Hace falta y todavía no está: al terminar otra parte, se abre esta. */
  missing?: boolean;
  invalid?: boolean;
  /** Se cierra sola al tocar una opción. */
  quick?: boolean;
  /** Recibe cómo darla por terminada, para lo que se elige con un botón. */
  panel: ReactNode | ((finish: () => void) => ReactNode);
};

/**
 * Una frase en lugar de una lista de campos: cada parte que se puede cambiar es
 * una pastilla con su icono y su flecha, y su panel se abre abajo, en el mismo
 * lugar. Los paneles están siempre montados: lo que llevan viaja en el
 * formulario aunque no se vean.
 */
export function Phrase({
  words,
  start,
  problem,
}: {
  words: readonly (string | PhrasePart | null)[];
  /** La que empieza abierta; sin decirlo, la primera que falta. */
  start?: string | null;
  /** Lo que respondió el último intento de guardar: con uno nuevo se abre lo que hay que corregir. */
  problem?: object;
}) {
  const id = useId();
  const parts = words.filter((word): word is PhrasePart => typeof word === "object" && word !== null);
  const missing = parts.find((part) => part.missing)?.key ?? null;
  const [open, setOpen] = useState<string | null>(() => parts.find((part) => part.invalid)?.key ?? (start === undefined ? missing : start));
  const [answered, setAnswered] = useState(problem);
  if (answered !== problem) {
    setAnswered(problem);
    const wrong = parts.find((part) => part.invalid);
    if (wrong) setOpen(wrong.key);
  }
  /** Se terminó una parte: sigue la que falte, si hay. */
  const [finished, setFinished] = useState<string | null>(null);
  if (finished) {
    setFinished(null);
    setOpen(missing === finished ? null : missing);
  }

  const finish = (key: string) => {
    setFinished(key);
    // Lo que tenía el foco deja de verse.
    document.getElementById(`${id}${key}pill`)?.focus({ preventScroll: true });
  };

  return (
    <>
      <p className={styles.sentence}>
        {words.map((word, index) =>
          word === null ? null : typeof word === "string" ? (
            <span key={index}>{word} </span>
          ) : (
            <Fragment key={word.key}>
              <button
                id={`${id}${word.key}pill`}
                type="button"
                className={styles.part}
                aria-expanded={open === word.key}
                aria-controls={`${id}${word.key}`}
                data-invalid={(word.invalid && open !== word.key) || undefined}
                onClick={() => setOpen(open === word.key ? null : word.key)}
              >
                <Icon name={word.icon} />
                <span>
                  <span className="visuallyHidden">{word.label}: </span>
                  {word.text}
                </span>
                <Icon name="chevronDown" className={styles.arrow} />
              </button>{" "}
            </Fragment>
          ),
        )}
      </p>
      <div className={styles.place}>
        {parts.map((part) => (
          <div
            key={part.key}
            id={`${id}${part.key}`}
            hidden={open !== part.key}
            className={`${styles.panel} enter`}
            // Con el teclado se recorren las opciones: solo un toque la da por elegida.
            onClick={
              part.quick
                ? (event) => {
                    if (event.detail > 0 && event.target instanceof HTMLInputElement && event.target.type === "radio") finish(part.key);
                  }
                : undefined
            }
          >
            {typeof part.panel === "function" ? part.panel(() => finish(part.key)) : part.panel}
          </div>
        ))}
      </div>
    </>
  );
}

export type Extra = {
  key: string;
  /** «Agregar una nota». */
  label: string;
  /** Ya tiene algo o hay que corregirlo: empieza a la vista. */
  shown?: boolean;
  content: ReactNode;
};

/** Lo que no hace falta: un botón «+» por cada cosa, que la pone a la vista. */
export function Extras({ items }: { items: readonly Extra[] }) {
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
