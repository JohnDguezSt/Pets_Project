import type { Ref } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import styles from "./Stepper.module.css";

const animalIcons: IconName[] = ["pawPrint", "cake", "venusAndMars", "search", "camera"];

/**
 * Indicador de pasos («Registrar mascota» por defecto, o los que se pasen).
 * Los puntos son decorativos; el texto «Paso N de M · …» es lo que se
 * anuncia y recibe el foco al cambiar de paso.
 */
export function Stepper({
  current,
  label,
  labelRef,
  currentIcon,
  icons = animalIcons,
  text,
}: {
  current: number;
  label?: string;
  labelRef?: Ref<HTMLParagraphElement>;
  /** Cambia el icono del paso actual (p. ej. «crop» al encuadrar la foto). */
  currentIcon?: IconName;
  /** Icono de cada paso; su número de elementos es el total de pasos. */
  icons?: readonly IconName[];
  /** Texto «Paso N de M · …» del paso actual (por defecto, el del alta). */
  text?: string;
}) {
  const t = getMessages().animalForm;
  return (
    <div className={styles.stepper}>
      <div className={styles.dots} aria-hidden="true">
        {icons.map((icon, index) => {
          const n = index + 1;
          const status = n < current ? "done" : n === current ? "current" : "next";
          return (
            <span key={`${index}-${icon}`} className={styles.item} data-status={status}>
              {index > 0 ? <span className={styles.line} /> : null}
              <span className={styles.dot}>
                {status === "done" ? <Icon name="check" /> : status === "current" ? <Icon name={currentIcon ?? icon} /> : null}
              </span>
            </span>
          );
        })}
      </div>
      <p ref={labelRef} tabIndex={-1} className={styles.label}>
        {text ?? t.step(current, label ?? t.stepNames[current - 1] ?? "")}
      </p>
    </div>
  );
}
