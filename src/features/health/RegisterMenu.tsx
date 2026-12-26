"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { Sheet, SheetBack } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import styles from "./RegisterMenu.module.css";
import { useRegisterWindow } from "./RegisterWindow";
import { registerOptions } from "./register-options";

export type RegisterAnimal = {
  id: string;
  name: string;
  photoUrl: string | null;
};

/**
 * Botón «Registrar» y su hoja «¿Qué quieres registrar?» (maqueta, sección
 * 14). En el perfil ya se sabe la mascota (`animalId`); desde Inicio o la
 * Agenda (`animals`), con más de una mascota primero se elige para cuál.
 * En el perfil abre directo la ventana de registro.
 */
export function RegisterMenu({
  animalId: fixed,
  animals = [],
  block = true,
  compact = false,
  label = getMessages().health.register,
}: {
  animalId?: string;
  animals?: readonly RegisterAnimal[];
  block?: boolean | "mobile";
  /** En escritorio angosto queda solo el icono (perfil). */
  compact?: boolean;
  label?: string;
}) {
  const t = getMessages().health;
  const [open, setOpen] = useState(false);
  const single = fixed ?? (animals.length === 1 ? animals[0]?.id : undefined);
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const animalId = single ?? picked;
  const close = () => setOpen(false);
  const openWindow = useRegisterWindow();

  return (
    <>
      <Button
        block={block}
        aria-haspopup="dialog"
        aria-label={compact ? label : undefined}
        className={compact ? styles.compact : undefined}
        onClick={() => {
          if (openWindow("vaccine")) return;
          setPicked(undefined);
          setOpen(true);
        }}
      >
        <Icon name="plus" />
        <span>{label}</span>
      </Button>
      <Sheet
        open={open}
        title={animalId ? t.registerTitle : t.choosePet}
        icon="plus"
        lead={!single && picked ? <SheetBack label={t.choosePetBack} onClick={() => setPicked(undefined)} /> : undefined}
        onClose={close}
      >
        {!animalId ? (
          <ul role="list" className={`${styles.list} enterList`}>
            {animals.map((animal) => (
              <li key={animal.id}>
                <button type="button" className={styles.option} onClick={() => setPicked(animal.id)}>
                  <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.pet} />
                  <span className={styles.text}>
                    <span className={styles.label}>{animal.name}</span>
                  </span>
                  <Icon name="chevronRight" className={styles.chevron} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <ul role="list" className={`${styles.list} enterList`} key={animalId}>
            {registerOptions.map((option) => (
              <li key={option.path}>
                <Link href={`/mis-mascotas/${animalId}/${option.path}`} className={styles.option} onClick={close}>
                  <span className={styles.dot} data-kind={option.kind}>
                    <Icon name={option.icon} />
                  </span>
                  <span className={styles.text}>
                    <span className={styles.label}>{t.kinds[option.kind].label}</span>
                    <span className={styles.hint}>{t.kinds[option.kind].hint}</span>
                  </span>
                  <Icon name="chevronRight" className={styles.chevron} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}
