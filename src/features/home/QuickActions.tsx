"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { Sheet } from "@/features/documents/Sheet";
import type { RegisterAnimal } from "@/features/health/RegisterMenu";
import { registerOptions } from "@/features/health/register-options";
import sheetStyles from "@/features/health/RegisterMenu.module.css";
import { getMessages } from "@/i18n";
import { QuickActionsCard } from "./QuickActionsCard";
import styles from "./QuickActions.module.css";

type Action = {
  path: string;
  kind: (typeof registerOptions)[number]["kind"] | "report";
  icon: IconName;
};

/** Lo mismo que ofrece «Registrar», más la ficha para el veterinario. */
const actions: readonly Action[] = [...registerOptions, { path: "ficha", kind: "report", icon: "stethoscope" }];

function Dot({ action }: { action: Action }) {
  return (
    <span className={sheetStyles.dot} data-kind={action.kind}>
      <Icon name={action.icon} />
    </span>
  );
}

/**
 * «Acciones rápidas» de Inicio (maqueta aprobada 2026-12-23): se toca la
 * acción y se elige la mascota. Con una sola mascota la acción abre directo su
 * pantalla; sin mascotas, invita a registrar la primera.
 */
export function QuickActions({ animals, className }: { animals: readonly RegisterAnimal[]; className?: string }) {
  const t = getMessages().home.quickActions;
  const [open, setOpen] = useState(false);
  // Se conserva al cerrar: la hoja sigue mostrando lo mismo mientras sale.
  const [action, setAction] = useState<Action>(actions[0]!);
  const only = animals.length === 1 ? animals[0] : undefined;
  const close = () => setOpen(false);

  return (
    <QuickActionsCard className={className}>
      <ul role="list" className={styles.grid}>
        {actions.map((item) => (
          <li key={item.kind}>
            {only ? (
              <Link href={`/mis-mascotas/${only.id}/${item.path}`} className={styles.action}>
                <Dot action={item} />
                {t.labels[item.kind]}
              </Link>
            ) : (
              <button
                type="button"
                className={styles.action}
                aria-haspopup="dialog"
                onClick={() => {
                  setAction(item);
                  setOpen(true);
                }}
              >
                <Dot action={item} />
                {t.labels[item.kind]}
              </button>
            )}
          </li>
        ))}
      </ul>
      <Sheet
        open={open}
        title={animals.length > 0 ? getMessages().health.choosePet : t.noPetsTitle}
        lead={<Dot action={action} />}
        onClose={close}
      >
        {animals.length > 0 ? (
          <>
            <p className={styles.note}>{t.titles[action.kind]}</p>
            <ul role="list" className={`${sheetStyles.list} enterList`}>
              {animals.map((animal) => (
                <li key={animal.id}>
                  <Link href={`/mis-mascotas/${animal.id}/${action.path}`} className={sheetStyles.option} onClick={close}>
                    <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={sheetStyles.pet} />
                    <span className={sheetStyles.text}>
                      <span className={sheetStyles.label}>{animal.name}</span>
                    </span>
                    <Icon name="chevronRight" className={sheetStyles.chevron} />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className={styles.note}>{t.noPetsText(t.labels[action.kind])}</p>
            <ButtonLink href="/mis-mascotas/nueva" block onClick={close}>
              <Icon name="plus" />
              {getMessages().myPets.add}
            </ButtonLink>
          </>
        )}
      </Sheet>
    </QuickActionsCard>
  );
}
