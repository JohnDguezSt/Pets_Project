import type { Ref } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import styles from "./Stepper.module.css";

const icons: IconName[] = ["pawPrint", "cake", "venusAndMars", "search", "camera"];

/**
 * Indicador de los 5 pasos de «Registrar mascota». Los puntos son
 * decorativos; el texto «Paso N de 5 · …» es lo que se anuncia y recibe el
 * foco al cambiar de paso.
 */
export function Stepper({
  current,
  label,
  labelRef,
  currentIcon,
}: {
  current: number;
  label?: string;
  labelRef?: Ref<HTMLParagraphElement>;
  /** Cambia el icono del paso actual (p. ej. «crop» al encuadrar la foto). */
  currentIcon?: IconName;
}) {
  const t = getMessages().animalForm;
  return (
    <div className={styles.stepper}>
      <div className={styles.dots} aria-hidden="true">
        {icons.map((icon, index) => {
          const n = index + 1;
          const status = n < current ? "done" : n === current ? "current" : "next";
          return (
            <span key={icon} className={styles.item} data-status={status}>
              {index > 0 ? <span className={styles.line} /> : null}
              <span className={styles.dot}>
                {status === "done" ? <Icon name="check" /> : status === "current" ? <Icon name={currentIcon ?? icon} /> : null}
              </span>
            </span>
          );
        })}
      </div>
      <p ref={labelRef} tabIndex={-1} className={styles.label}>
        {t.step(current, label ?? t.stepNames[current - 1] ?? "")}
      </p>
    </div>
  );
}
