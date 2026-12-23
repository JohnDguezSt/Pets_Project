"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { getMessages } from "@/i18n";
import styles from "./RegisterMenu.module.css";

type Option = {
  path: string;
  kind: "vaccine" | "treatment" | "weight" | "note" | "document";
  icon: IconName;
};

/** Lo que se puede registrar; también lo usan las «Acciones rápidas» de Inicio. */
export const registerOptions: readonly Option[] = [
  { path: "registrar/vacuna", kind: "vaccine", icon: "syringe" },
  { path: "registrar/tratamiento", kind: "treatment", icon: "pill" },
  { path: "registrar/peso", kind: "weight", icon: "weight" },
  { path: "registrar/nota", kind: "note", icon: "stickyNote" },
  { path: "documentos/nuevo", kind: "document", icon: "fileText" },
];

export type RegisterAnimal = {
  id: string;
  name: string;
  photoUrl: string | null;
};

/**
 * Botón «Registrar» y su hoja «¿Qué quieres registrar?» (maqueta, sección
 * 14). En el perfil ya se sabe la mascota (`animalId`); desde Inicio o la
 * Agenda (`animals`), con más de una mascota primero se elige para cuál.
 * Es un `<dialog>` modal: el navegador atrapa el foco, Esc lo cierra y el
 * foco vuelve al botón.
 */
export function RegisterMenu({
  animalId: fixed,
  animals = [],
  block = true,
}: {
  animalId?: string;
  animals?: readonly RegisterAnimal[];
  block?: boolean | "mobile";
}) {
  const t = getMessages().health;
  const uid = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const single = fixed ?? (animals.length === 1 ? animals[0]?.id : undefined);
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const animalId = single ?? picked;
  const close = () => dialogRef.current?.close();

  return (
    <>
      <Button
        block={block}
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        <Icon name="plus" />
        {t.register}
      </Button>
      <dialog
        ref={dialogRef}
        className={styles.sheet}
        aria-labelledby={`${uid}register-title`}
        onClose={() => setPicked(undefined)}
        // Tocar fuera de la hoja (el fondo) la cierra.
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className={styles.content}>
          <span className={styles.grab} aria-hidden="true" />
          <div className={styles.head}>
            {!single && picked ? (
              <button
                type="button"
                className={styles.close}
                onClick={() => setPicked(undefined)}
                aria-label={t.choosePetBack}
              >
                <Icon name="arrowLeft" />
              </button>
            ) : null}
            <h2 id={`${uid}register-title`} className={styles.title}>
              {animalId ? t.registerTitle : t.choosePet}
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
          {!animalId ? (
            <ul role="list" className={`${styles.list} enterList`}>
              {animals.map((animal) => (
                <li key={animal.id}>
                  <button
                    type="button"
                    className={styles.option}
                    onClick={() => setPicked(animal.id)}
                  >
                    <PetPhoto
                      id={animal.id}
                      name={animal.name}
                      url={animal.photoUrl}
                      className={styles.pet}
                    />
                    <span className={styles.text}>
                      <span className={styles.label}>{animal.name}</span>
                    </span>
                    <Icon name="chevronRight" className={styles.chevron} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <ul
              role="list"
              className={`${styles.list} enterList`}
              key={animalId}
            >
              {registerOptions.map((option) => (
                <li key={option.path}>
                  <Link
                    href={`/mis-mascotas/${animalId}/${option.path}`}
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
            </ul>
          )}
        </div>
      </dialog>
    </>
  );
}
