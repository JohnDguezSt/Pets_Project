"use client";

import Link from "next/link";
import { useRef } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import styles from "./RegisterMenu.module.css";

type Option = {
  slug: string;
  kind: "vaccine" | "treatment" | "weight" | "note";
  icon: IconName;
};

const options: readonly Option[] = [
  { slug: "vacuna", kind: "vaccine", icon: "syringe" },
  { slug: "tratamiento", kind: "treatment", icon: "pill" },
  { slug: "peso", kind: "weight", icon: "weight" },
  { slug: "nota", kind: "note", icon: "stickyNote" },
];

const soon = [{ kind: "document", icon: "fileText" }] as const;

/**
 * Botón «Registrar» del perfil (UX-5) y su hoja «¿Qué quieres registrar?»
 * (maqueta, sección 14). Es un `<dialog>` modal: el navegador atrapa el foco,
 * Esc lo cierra y el foco vuelve al botón. Documento llega después (hito 4).
 */
export function RegisterMenu({ animalId }: { animalId: string }) {
  const t = getMessages().health;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const close = () => dialogRef.current?.close();

  return (
    <>
      <Button
        block
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        <Icon name="plus" />
        {t.register}
      </Button>
      <dialog
        ref={dialogRef}
        className={styles.sheet}
        aria-labelledby={`${animalId}-register-title`}
        // Tocar fuera de la hoja (el fondo) la cierra.
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className={styles.content}>
          <span className={styles.grab} aria-hidden="true" />
          <div className={styles.head}>
            <h2 id={`${animalId}-register-title`} className={styles.title}>
              {t.registerTitle}
            </h2>
            <button
              type="button"
              className={styles.close}
              onClick={close}
              aria-label={t.close}
            >
              <Icon name="x" />
            </button>
          </div>
          <ul role="list" className={styles.list}>
            {options.map((option) => (
              <li key={option.slug}>
                <Link
                  href={`/mis-mascotas/${animalId}/registrar/${option.slug}`}
                  className={styles.option}
                  onClick={close}
                >
                  <span className={styles.dot} data-kind={option.kind}>
                    <Icon name={option.icon} />
                  </span>
                  <span className={styles.text}>
                    <span className={styles.label}>
                      {t.kinds[option.kind].label}
                    </span>
                    <span className={styles.hint}>
                      {t.kinds[option.kind].hint}
                    </span>
                  </span>
                  <Icon name="chevronRight" className={styles.chevron} />
                </Link>
              </li>
            ))}
            {soon.map((option) => (
              <li key={option.kind} className={styles.option} data-soon="">
                <span className={styles.dot} data-kind="soon">
                  <Icon name={option.icon} />
                </span>
                <span className={styles.text}>
                  <span className={styles.label}>
                    {t.kinds[option.kind].label}
                  </span>
                  <span className={styles.hint}>
                    {t.kinds[option.kind].hint}
                  </span>
                </span>
                <span className={styles.tag}>{t.soonTag}</span>
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}
