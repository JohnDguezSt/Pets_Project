"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { Sheet, SheetBack } from "@/features/documents/Sheet";
import type { RegisterAnimal } from "@/features/health/RegisterMenu";
import { openHere } from "@/features/health/RegisterWindow";
import { registerOptions } from "@/features/health/register-options";
import sheetStyles from "@/features/health/RegisterMenu.module.css";
import { getMessages } from "@/i18n";
import styles from "./Register.module.css";

type Action = {
  path: string;
  kind: (typeof registerOptions)[number]["kind"] | "report";
  icon: IconName;
};

/** Lo mismo que ofrece «Registrar» en el perfil, más la ficha para el veterinario. */
const actions: readonly Action[] = [...registerOptions, { path: "ficha", kind: "report", icon: "stethoscope" }];

/** Agendar no es registrar algo que ya pasó: va aparte, en un botón ancho. */
const visitAction = actions.find((action) => action.kind === "visit")!;
const gridActions = actions.filter((action) => action !== visitAction);

/** Lugar de la imagen 3D de cada acción; mientras llega, su icono. */
function Art({ action }: { action: Action }) {
  return (
    <span className={styles.art} aria-hidden="true">
      <Icon name={action.icon} />
    </span>
  );
}

/**
 * Las acciones de registro. Con una sola mascota cada una abre directo su
 * pantalla; con varias (o ninguna) avisa con `onPick` para seguir en la hoja.
 */
function ActionGrid({ animals, onPick }: { animals: readonly RegisterAnimal[]; onPick: (action: Action) => void }) {
  const t = getMessages().home.quickActions;
  const only = animals.length === 1 ? animals[0] : undefined;
  const button = (action: Action, className: string | undefined, content: ReactNode) =>
    only ? (
      <Link href={`/mis-mascotas/${only.id}/${action.path}`} className={className} onClick={(event) => openHere(event, only.id, action.path)}>
        {content}
      </Link>
    ) : (
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => onPick(action)}>
        {content}
      </button>
    );
  return (
    <>
      {button(
        visitAction,
        styles.visit,
        <>
          <Icon name={visitAction.icon} />
          {t.labels.visit}
        </>,
      )}
      <ul role="list" className={`${styles.actions} enterList`}>
        {gridActions.map((action) => (
          <li key={action.kind}>
            {button(
              action,
              styles.action,
              <>
                <Art action={action} />
                {t.labels[action.kind]}
              </>,
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

/** «¿Para quién?» de una acción ya elegida; sin mascotas, invita a registrar la primera. */
function PickPet({ action, animals, onClose }: { action: Action; animals: readonly RegisterAnimal[]; onClose: () => void }) {
  const t = getMessages().home.quickActions;
  if (animals.length === 0)
    return (
      <>
        <p className={styles.note}>{t.noPetsText(t.labels[action.kind])}</p>
        <ButtonLink href="/mis-mascotas/nueva" block onClick={onClose}>
          <Icon name="plus" />
          {getMessages().myPets.add}
        </ButtonLink>
      </>
    );
  return (
    <>
      <p className={styles.note}>{t.titles[action.kind]}</p>
      <ul role="list" className={`${sheetStyles.list} enterList`}>
        {animals.map((animal) => (
          <li key={animal.id}>
            <Link href={`/mis-mascotas/${animal.id}/${action.path}`} className={sheetStyles.option} onClick={onClose}>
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
  );
}

const pickTitle = (animals: readonly RegisterAnimal[]) =>
  animals.length > 0 ? getMessages().health.choosePet : getMessages().home.quickActions.noPetsTitle;

/** Las acciones a la vista (Inicio): se toca una y, si hace falta, se elige la mascota. */
export function QuickActions({ animals }: { animals: readonly RegisterAnimal[] }) {
  const [open, setOpen] = useState(false);
  // Se conserva al cerrar: la hoja sigue mostrando lo mismo mientras sale.
  const [action, setAction] = useState<Action>(actions[0]!);
  const close = () => setOpen(false);
  return (
    <>
      <ActionGrid
        animals={animals}
        onPick={(next) => {
          setAction(next);
          setOpen(true);
        }}
      />
      <Sheet open={open} title={pickTitle(animals)} icon={action.icon} onClose={close}>
        <PickPet action={action} animals={animals} onClose={close} />
      </Sheet>
    </>
  );
}

/**
 * Botón redondo «+» del menú flotante (celular y tableta): abre una hoja con
 * las mismas acciones. Encaja en el recorte de la barra.
 */
export function RegisterFab({ animals: all }: { animals: readonly RegisterAnimal[] }) {
  const path = usePathname();
  // En el perfil de una mascota ya se sabe para quién es.
  const here = all.filter((animal) => path.startsWith(`/mis-mascotas/${animal.id}`));
  const animals = here.length > 0 ? here : all;
  const t = getMessages().home.quickActions;
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  const show = (next: Action | null) => {
    setAction(next);
    // El botón tocado desaparece: el foco pasa a lo nuevo.
    requestAnimationFrame(() => content.current?.querySelector<HTMLElement>("a, button")?.focus());
  };
  return (
    <>
      <button
        type="button"
        data-cut="pill"
        className={styles.fab}
        aria-label={t.title}
        aria-haspopup="dialog"
        onClick={() => {
          setAction(null);
          setOpen(true);
        }}
      >
        <Icon name="plus" />
      </button>
      <Sheet
        open={open}
        title={action ? pickTitle(animals) : getMessages().health.registerTitle}
        icon="plus"
        lead={action ? <SheetBack label={t.back} onClick={() => show(null)} /> : undefined}
        onClose={close}
      >
        <div ref={content} key={action?.kind ?? "actions"} className={`${styles.step} enter`}>
          {action ? <PickPet action={action} animals={animals} onClose={close} /> : <ActionGrid animals={animals} onPick={show} />}
        </div>
      </Sheet>
    </>
  );
}
