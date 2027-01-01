"use client";

import { Fragment, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { isStill } from "@/design-system/still";
import { getMessages } from "@/i18n";
import styles from "./Boxes.module.css";
import phrase from "./Phrase.module.css";

export type Box = {
  key: string;
  icon: IconName;
  /** La pregunta: «¿Cuándo se la pusieron?». */
  label: string;
  /** Cómo se lee en el cuadro, si la pregunta es larga: «Cuándo». */
  short?: string;
  /** Lo elegido; vacío si todavía no hay nada. */
  text: string;
  /** Siempre a la vista, a todo el ancho; sin él, es un cuadro que se abre al tocarlo. */
  open?: boolean;
  /** Se puede guardar sin esto. */
  optional?: boolean;
  invalid?: boolean;
  /** Una línea para quien no sabe de qué se trata. */
  help?: string;
  /** Se cierra sola al tocar una opción. */
  quick?: boolean;
  /** Recibe cómo darla por terminada, para lo que se elige con un botón. */
  panel: ReactNode | ((finish: () => void) => ReactNode);
};

const capital = (text: string) => text.charAt(0).toLocaleUpperCase("es-MX") + text.slice(1);

/**
 * Lo de salud: cada dato en su propio cuadro, todos alineados (maqueta aprobada
 * el 1 ene 2027; la frase con pastillas queda solo para rutinas). Lo principal
 * está siempre a la vista; lo demás son cuadros de dos en dos que se abren ahí
 * mismo. El círculo cambia a una palomita cuando ya está. Los paneles están
 * siempre montados: lo que llevan viaja en el formulario aunque no se vean.
 */
export function Boxes({ boxes, problem }: { boxes: readonly (Box | null)[]; /** Lo que respondió el último intento de guardar: con uno nuevo se abre lo que hay que corregir. */ problem?: object }) {
  const id = useId();
  const list = boxes.filter((box) => box !== null);
  const closed = list.filter((box) => !box.open);
  const wrong = () => closed.find((box) => box.invalid)?.key;
  const [open, setOpen] = useState<string | null>(() => wrong() ?? null);
  const [answered, setAnswered] = useState(problem);
  if (answered !== problem) {
    setAnswered(problem);
    const next = wrong();
    if (next) setOpen(next);
  }
  /** Se terminó un cuadro: se abre el siguiente que falte, si hay. */
  const [finished, setFinished] = useState<string | null>(null);
  if (finished) {
    setFinished(null);
    setOpen(closed.find((box) => !box.text && !box.optional && box.key !== finished)?.key ?? null);
  }
  // El panel que se abre queda a la vista aunque esté más abajo.
  const seen = useRef(open);
  useEffect(() => {
    if (seen.current === open) return;
    seen.current = open;
    if (open) document.getElementById(`${id}${open}`)?.scrollIntoView({ block: "nearest", behavior: isStill() ? "auto" : "smooth" });
  }, [id, open]);
  const finish = (key: string) => {
    setFinished(key);
    // Lo que tenía el foco deja de verse.
    document.getElementById(`${id}${key}tile`)?.focus({ preventScroll: true });
  };
  const panel = (box: Box) => (typeof box.panel === "function" ? box.panel(() => finish(box.key)) : box.panel);

  // Los cuadros seguidos van en una misma cuadrícula, con su panel abajo.
  const rows = list.reduce<Box[][]>((all, box) => {
    const last = all.at(-1);
    if (box.open || !last || last[0]!.open) all.push([box]);
    else last.push(box);
    return all;
  }, []);

  return rows.map((row) =>
    row[0]!.open ? (
      <div key={row[0]!.key} className={`${phrase.panel} enter`} data-box={row[0]!.label} data-wrong-box={row[0]!.invalid || undefined}>
        <div className={styles.head}>
          <Mark box={row[0]!} />
          <h3>{row[0]!.label}</h3>
          {row[0]!.optional && !row[0]!.text ? <span>{getMessages().boxes.optional}</span> : null}
        </div>
        {row[0]!.help ? <p className={phrase.note}>{row[0]!.help}</p> : null}
        {panel(row[0]!)}
      </div>
    ) : (
      <Fragment key={row[0]!.key}>
        <div className={styles.tiles}>
          {row.map((box) => (
            <button
              key={box.key}
              id={`${id}${box.key}tile`}
              type="button"
              className={styles.tile}
              aria-expanded={open === box.key}
              aria-controls={`${id}${box.key}`}
              data-wrong={(box.invalid && open !== box.key) || undefined}
              onClick={() => setOpen(open === box.key ? null : box.key)}
            >
              <Mark box={box} />
              <span className={styles.text}>
                <span className="visuallyHidden">{box.label}: </span>
                <small aria-hidden="true">{box.short ?? box.label}</small>
                <b>{box.text ? capital(box.text) : getMessages().boxes[box.optional ? "optional" : box.invalid ? "missing" : "choose"]}</b>
              </span>
              <Icon name="chevronDown" className={styles.arrow} />
            </button>
          ))}
        </div>
        <div className={phrase.place}>
          {row.map((box) => (
            <div
              key={box.key}
              id={`${id}${box.key}`}
              hidden={open !== box.key}
              className={`${phrase.panel} ${styles.opened} enter`}
              // Con el teclado se recorren las opciones: solo un toque la da por elegida.
              onClick={
                box.quick
                  ? (event) => {
                      if (event.detail > 0 && event.target instanceof HTMLInputElement && event.target.type === "radio") finish(box.key);
                    }
                  : undefined
              }
            >
              <h3 className={phrase.question}>{box.label}</h3>
              {box.help ? <p className={phrase.note}>{box.help}</p> : null}
              {panel(box)}
            </div>
          ))}
        </div>
      </Fragment>
    ),
  );
}

/** Su dibujo o, cuando ya está, una palomita. */
function Mark({ box }: { box: Box }) {
  return (
    <span className={styles.mark} data-done={Boolean(box.text) || undefined}>
      <Icon name={box.text ? "check" : box.icon} />
    </span>
  );
}

/** Lo más común, con un toque: botones del mismo tamaño, dos por renglón (o cuatro, si son cortos). */
export function Picks({
  label,
  options,
  value,
  small = false,
  thirds = false,
  onPick,
}: {
  label: string;
  options: readonly { value: string; label: ReactNode; icon?: IconName }[];
  value: string;
  small?: boolean;
  /** Tres por renglón, para palabras cortas. */
  thirds?: boolean;
  onPick: (value: string) => void;
}) {
  return (
    <div className={styles.picks} role="group" aria-label={label} data-small={small || undefined} data-thirds={thirds || undefined}>
      {options.map((option) => (
        <button key={option.value} type="button" className={styles.pick} aria-pressed={value === option.value} onClick={() => onPick(option.value)}>
          {option.icon ? (
            <span className={styles.pickIcon}>
              <Icon name={value === option.value ? "check" : option.icon} />
            </span>
          ) : null}
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
}
