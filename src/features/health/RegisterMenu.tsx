"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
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
 * foco vuelve al botón. Documento llega después (hito 4).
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
          )}
        </div>
      </dialog>
    </>
  );
}
