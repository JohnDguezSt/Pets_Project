"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Button, ButtonLink } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { Sheet, SheetBack } from "@/features/documents/Sheet";
import { CareArt, hasCareArt } from "@/features/health/CareArt";
import type { RegisterAnimal } from "@/features/health/RegisterMenu";
import { openHere } from "@/features/health/RegisterWindow";
import { registerOptions } from "@/features/health/register-options";
import sheetStyles from "@/features/health/RegisterMenu.module.css";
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

/** Agendar no es registrar algo que ya pasó: va aparte, en un botón ancho. */
const visitAction = actions.find((action) => action.kind === "visit")!;
/** La ficha tampoco registra nada: va al final, llenando su fila. */
const reportAction = actions.find((action) => action.kind === "report")!;
const gridActions = actions.filter((action) => action !== visitAction && action !== reportAction);
/** En Inicio, seis tarjetas iguales; la comida y la ficha PDF están en «Registrar» y en el perfil. */
const tileActions = actions.filter((action) => action.kind !== "report" && action.kind !== "food");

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

type PickProps = { animals: readonly RegisterAnimal[]; onPick: (action: Action) => void };

/** Una acción: con una sola mascota abre directo su pantalla; con varias (o ninguna) avisa con `onPick` para seguir en la hoja. */
function ActionButton({ action, animals, onPick, className, children }: PickProps & { action: Action; className?: string; children: ReactNode }) {
  const only = animals.length === 1 ? animals[0] : undefined;
  const press = usePress();
  return only ? (
    <Link href={`/mis-mascotas/${only.id}/${action.path}`} className={className} onClick={(event) => openHere(event, only.id, action.path)} {...press}>
      {children}
    </Link>
  ) : (
    <button type="button" className={className} aria-haspopup="dialog" onClick={() => onPick(action)} {...press}>
      {children}
    </button>
  );
}

/** Todas las acciones, dentro de la hoja «¿Qué quieres registrar?». */
function ActionGrid(props: PickProps) {
  const t = getMessages().home.quickActions;
  return (
    <>
      <ActionButton {...props} action={visitAction} className={styles.visit}>
        <Icon name={visitAction.icon} />
        {t.labels.visit}
      </ActionButton>
      <ul role="list" className={`${styles.tiles} enterList`}>
        {gridActions.map((action) => (
          <li key={action.kind}>
            <ActionButton {...props} action={action} className={styles.push}>
              <Face action={action} label={t.labels[action.kind]} />
            </ActionButton>
          </li>
        ))}
        <li className={styles.last}>
          <ActionButton {...props} action={reportAction} className={styles.push}>
            <Face action={reportAction} label={t.labels.report} />
          </ActionButton>
        </li>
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

/** La hoja «¿Para qué mascota?» y cómo abrirla para una acción. */
function usePetPicker(animals: readonly RegisterAnimal[]) {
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
      <Sheet open={open} title={pickTitle(animals)} icon={action.icon} onClose={close}>
        <PickPet action={action} animals={animals} onClose={close} />
      </Sheet>
    ),
  };
}

/** «Registro rápido» de Inicio: tarjetas chicas con su icono 3D y su etiqueta. */
export function QuickActions({ animals }: { animals: readonly RegisterAnimal[] }) {
  const t = getMessages().home.quickActions;
  const { onPick, sheet } = usePetPicker(animals);
  return (
    <>
      <ul role="list" className={`${styles.tiles} enterList`}>
        {tileActions.map((action) => (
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
  const [action, setAction] = useState<Action | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  const show = (next: Action | null) => {
    setAction(next);
    // El botón tocado desaparece: el foco pasa a lo nuevo.
    requestAnimationFrame(() => content.current?.querySelector<HTMLElement>("a, button")?.focus());
  };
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
      <Sheet
        open={open}
        title={action ? pickTitle(animals) : getMessages().health.registerTitle}
        icon="zap"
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
