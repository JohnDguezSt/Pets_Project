"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Button, ButtonLink } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { SheetBack } from "@/features/documents/Sheet";
import { CareArt, hasCareArt } from "@/features/health/CareArt";
import type { RegisterAnimal } from "@/features/health/RegisterMenu";
import { openHere } from "@/features/health/open-here";
import { registerOptions } from "@/features/health/register-options";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import rows from "@/features/home/Rows.module.css";
import styles from "./Register.module.css";
import { usePress } from "./use-press";

type Action = {
  path: string;
  kind: (typeof registerOptions)[number]["kind"] | "report";
  icon: IconName;
};

/** Lo mismo que ofrece «Registrar» en el perfil, más la ficha para el veterinario. */
const actions: readonly Action[] = [...registerOptions, { path: "ficha", kind: "report", icon: "stethoscope" }];

/** En Inicio van las que registran o agendan; la ficha se queda en «Registrar» y en el perfil. */
const homeActions = actions.filter((action) => action.kind !== "report");

/** Lo que va dentro de un botón con volumen: la cara que baja, con su icono y su nombre. */
function Face({ action, label }: { action: Action; label: string }) {
  return (
    <span className={styles.face}>
      <span className={styles.art} aria-hidden="true">
        {hasCareArt(action.kind) ? <CareArt kind={action.kind} /> : <Icon name={action.icon} />}
      </span>
      {label}
    </span>
  );
}

type PickProps = {
  animals: readonly RegisterAnimal[];
  onPick: (action: Action) => void;
  /** Lo que se llena en esta misma ventana: también avisa con `onPick`. */
  here?: (kind: Action["kind"]) => boolean;
};

/** Una acción: con una sola mascota abre directo su pantalla; con varias (o ninguna) avisa con `onPick` para seguir en la hoja. */
function ActionButton({ action, animals, onPick, here, className, children }: PickProps & { action: Action; className?: string; children: ReactNode }) {
  const only = animals.length === 1 ? animals[0] : undefined;
  const press = usePress();
  const stays = here?.(action.kind) ?? false;
  return only && !stays ? (
    <Link href={`/mis-mascotas/${only.id}/${action.path}`} className={className} onClick={(event) => openHere(event, only.id, action.path)} {...press}>
      {children}
    </Link>
  ) : (
    <button type="button" className={className} aria-haspopup={stays ? undefined : "dialog"} onClick={() => onPick(action)} {...press}>
      {children}
    </button>
  );
}

/** Todas las acciones, en «¿Qué quieres registrar?». */
export function ActionGrid(props: PickProps) {
  const t = getMessages().home.quickActions;
  return (
    <ul role="list" className={`${styles.tiles} ${styles.sheet} enterList`}>
      {actions.map((action) => (
        <li key={action.kind}>
          <ActionButton {...props} action={action} className={styles.push}>
            <Face action={action} label={action.kind === "visit" ? t.visitShort : t.labels[action.kind]} />
          </ActionButton>
        </li>
      ))}
    </ul>
  );
}

/** Sin mascotas, invita a registrar la primera. */
function NoPets({ action, onClose }: { action: Action; onClose: () => void }) {
  const t = getMessages().home.quickActions;
  return (
    <>
      <p className={styles.note}>{t.noPetsText(t.labels[action.kind])}</p>
      <ButtonLink href="/mis-mascotas/nueva" block onClick={onClose}>
        <Icon name="plus" />
        {getMessages().myPets.add}
      </ButtonLink>
    </>
  );
}

const pickTitle = (animals: readonly RegisterAnimal[]) =>
  animals.length > 0 ? getMessages().health.choosePet : getMessages().home.quickActions.noPetsTitle;

/** «¿Para qué mascota?», ya elegida la acción, y cómo abrirla. */
function usePetPicker(animals: readonly RegisterAnimal[]) {
  const t = getMessages().home.quickActions;
  const [open, setOpen] = useState(false);
  // Se conserva al cerrar: la hoja sigue mostrando lo mismo mientras sale.
  const [action, setAction] = useState<Action>(actions[0]!);
  const close = () => setOpen(false);
  return {
    onPick: (next: Action) => {
      setAction(next);
      setOpen(true);
    },
    sheet: (
      <PetSheet open={open} title={pickTitle(animals)} together art={hasCareArt(action.kind) ? action.kind : undefined} onClose={close}>
        {animals.length === 0 ? (
          <NoPets action={action} onClose={close} />
        ) : (
          <>
            <p className={styles.note}>{t.titles[action.kind]}</p>
            <ul role="list" className={`${styles.faces} enterList`}>
              {animals.map((animal) => (
                <li key={animal.id}>
                  <Link href={`/mis-mascotas/${animal.id}/${action.path}`} className={styles.pet} onClick={close}>
                    <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.photo} />
                    {animal.name}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </PetSheet>
    ),
  };
}

/** «Registro rápido» de Inicio: tarjetas chicas con su icono 3D y su etiqueta. */
export function QuickActions({ animals }: { animals: readonly RegisterAnimal[] }) {
  const t = getMessages().home.quickActions;
  const { onPick, sheet } = usePetPicker(animals);
  return (
    <>
      <ul role="list" className={`${styles.tiles} ${styles.home} enterList`}>
        {homeActions.map((action) => (
          <li key={action.kind}>
            <ActionButton action={action} animals={animals} onPick={onPick} className={styles.push}>
              <Face action={action} label={action.kind === "visit" ? t.visitShort : t.labels[action.kind]} />
            </ActionButton>
          </li>
        ))}
      </ul>
      {sheet}
    </>
  );
}

/** Por dónde empezar cuando aún no hay cuidados: cada renglón abre su registro. */
export function StarterRows({ animals }: { animals: readonly RegisterAnimal[] }) {
  const t = getMessages().home.starter;
  const { onPick, sheet } = usePetPicker(animals);
  const row = (icon: IconName, item: { title: string; text: string }) => (
    <>
      <span className={`${rows.art} grain`} aria-hidden="true">
        <Icon name={icon} />
      </span>
      <span className={rows.text}>
        <span className={rows.name}>{item.title}</span>
        {item.text}
      </span>
      <span className={rows.when}>{t.add}</span>
    </>
  );
  return (
    <>
      <ul role="list" className={`${rows.list} enterList`}>
        {(["vaccine", "weight"] as const).map((kind) => {
          const action = actions.find((item) => item.kind === kind)!;
          return (
            <li key={kind}>
              <ActionButton action={action} animals={animals} onPick={onPick} className={rows.row}>
                {row(action.icon, t[kind])}
              </ActionButton>
            </li>
          );
        })}
        <li>
          <Link href="/veterinarios" className={rows.row}>
            {row("stethoscope", t.vet)}
          </Link>
        </li>
      </ul>
      {sheet}
    </>
  );
}

/** Cómo se ve el botón que abre las acciones: en cada menú y en «lo que sigue». */
type RegisterLook = "bottom" | "side" | "next" | "neutral";

/**
 * Botón que abre una hoja con todas las acciones: el «+» del menú flotante,
 * «Registrar» en el de computadora y el de «lo que sigue» cuando no hay nada.
 */
export function RegisterButton({ animals: all, look }: { animals: readonly RegisterAnimal[]; look: RegisterLook }) {
  const path = usePathname();
  // En el perfil de una mascota ya se sabe para quién es.
  const here = all.filter((animal) => path.startsWith(`/mis-mascotas/${animal.id}`));
  const animals = here.length > 0 ? here : all;
  const t = getMessages().home.quickActions;
  const [open, setOpen] = useState(false);
  /** Sin mascotas: lo que quiso registrar. */
  const [action, setAction] = useState<Action | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const who = animals.find((animal) => animal.id === picked) ?? animals[0];
  const close = () => setOpen(false);
  const start = () => {
    setAction(null);
    setOpen(true);
  };
  return (
    <>
      {look === "bottom" ? (
        <button type="button" className={styles.fab} aria-label={t.title} aria-haspopup="dialog" onClick={start}>
          <Icon name="plus" />
        </button>
      ) : look === "side" ? (
        <button type="button" className={styles.side} aria-label={t.sideLabel} aria-haspopup="dialog" onClick={start}>
          <Icon name="plus" />
          {getMessages().health.register}
        </button>
      ) : (
        <Button block variant={look} aria-haspopup="dialog" onClick={start}>
          <Icon name="plus" />
          {look === "next" ? getMessages().home.next.register : getMessages().home.next.add}
        </Button>
      )}
      <PetSheet
        open={open}
        wide
        petId={who?.id}
        title={action ? pickTitle(animals) : getMessages().health.registerTitle}
        lead={action ? <SheetBack label={t.back} onClick={() => setAction(null)} /> : undefined}
        onClose={close}
      >
        <div key={action?.kind ?? "actions"} className={`${styles.step} enter`}>
          {action ? (
            <NoPets action={action} onClose={close} />
          ) : (
            <>
              {animals.length > 1 ? (
                <div role="group" aria-label={getMessages().health.choosePet} className={styles.faces}>
                  {animals.map((animal) => (
                    <button key={animal.id} type="button" className={styles.pet} aria-pressed={animal.id === who?.id} onClick={() => setPicked(animal.id)}>
                      <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.photo} />
                      {animal.name}
                    </button>
                  ))}
                </div>
              ) : null}
              <ActionGrid animals={who ? [who] : []} onPick={setAction} />
            </>
          )}
        </div>
      </PetSheet>
    </>
  );
}
