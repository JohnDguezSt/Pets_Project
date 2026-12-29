"use client";

import Link from "next/link";
import { createContext, type MouseEvent, type ReactNode, use, useEffect, useEffectEvent, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Carved } from "@/design-system/patterns";
import type { SelectItem } from "@/design-system/primitives";
import type { DocumentKind } from "@/domain/documents/documents";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { openDiaryHere } from "@/features/diary/DiaryWindow";
import { DocumentForm } from "@/features/documents/DocumentForm";
import { Sheet, sheetFace } from "@/features/documents/Sheet";
import { openPlateHere } from "@/features/feeding/PlateWindow";
import { openRoutineHere } from "@/features/routines/RoutineWindow";
import { VisitForm } from "@/features/visits/VisitForm";
import { getMessages } from "@/i18n";
import type { Veterinarian } from "@/server/veterinarians";
import { recordHealth, recordVaccineHere } from "./actions";
import { type HealthKind, kindBySlug } from "./form-state";
import { HealthForm } from "./HealthForm";
import { DIARY_PATH, FOOD_PATH, ROUTINE_PATH, registerOptions } from "./register-options";
import styles from "./RegisterWindow.module.css";
import type { VaccineAid } from "./vaccine-aid";

type Tab = HealthKind | "document" | "visit";
type Open = (tab: Tab, documentKind?: DocumentKind) => boolean;

const WindowContext = createContext<Open | null>(null);

/** Abre la ventana de registro si hay una en la pantalla; si devuelve false, quien llama sigue con sus páginas. */
export const useRegisterWindow = (): Open => use(WindowContext) ?? (() => false);

/** La ventana de la pantalla visible, para el menú flotante, que vive fuera de ella. */
let shown: { animalId: string; open: Open } | null = null;

/** Qué se registra en una ruta de la mascota; null si es otra página. */
function tabOf(path: string): Tab | null {
  if (path === "documentos/nuevo") return "document";
  if (path === "registrar/cita") return "visit";
  const slug = path.replace(/^registrar\//, "");
  return slug !== path && slug in kindBySlug ? kindBySlug[slug as keyof typeof kindBySlug] : null;
}

/** Con Ctrl, Mayús o el botón central, un enlace abre su página como siempre. */
const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** El diario, su plato y sus rutinas tienen su propia ventana. */
const ownWindows: Record<string, (animalId: string) => boolean> = { [DIARY_PATH]: openDiaryHere, [FOOD_PATH]: openPlateHere, [ROUTINE_PATH]: openRoutineHere };

/** Un enlace de fuera de la pantalla: si ahí está la ventana de esa mascota, la abre en lugar de cambiar de página. */
export function openHere(event: MouseEvent, animalId: string, path: string) {
  const own = ownWindows[path];
  if (own) {
    if (isPlainClick(event) && own(animalId)) event.preventDefault();
    return;
  }
  const tab = tabOf(path);
  if (tab && shown?.animalId === animalId && isPlainClick(event) && shown.open(tab)) event.preventDefault();
}

const TABS: readonly Tab[] = ["visit", "vaccine", "weight", "document"];
/** Al final, lo que no se llena aquí: la comida, las rutinas y el diario tienen su ventana y el tratamiento, su página. */
const LAST = ["food", "routine", "diary", "treatment"];
const options = [...registerOptions].sort((a, b) => LAST.indexOf(a.kind) - LAST.indexOf(b.kind));

/**
 * Registrar sin salir del perfil: cita, vacuna, peso y documento en una
 * ventana con pestañas; «Comida», «Rutina» y «Diario» abren la suya. Los enlaces a esas pantallas siguen siendo enlaces
 * (sirven en otra pestaña del navegador); al tocarlos aquí, abren la ventana.
 * El tratamiento conserva su página.
 */
export function RegisterWindow({
  animalId,
  name,
  photoUrl,
  today,
  aid,
  previousWeight,
  documents,
  vets,
  questions,
  saved,
  fromCard = false,
  children,
}: {
  animalId: string;
  name: string;
  photoUrl: string | null;
  /** «Hoy» de la persona (AAAA-MM-DD). */
  today: string;
  aid?: VaccineAid;
  /** «El anterior fue 12.1 kg, el 10 de diciembre.» */
  previousWeight?: string;
  documents: { hasCard: boolean; links: SelectItem[]; placeholders: Record<DocumentKind, string> };
  /** Los de la persona, para la cita. */
  vets: readonly Veterinarian[];
  /** Lo que marcó para preguntar, para la cita. */
  questions: readonly string[];
  /** Cuántos registros tiene: al cambiar, lo que se escribió ya se guardó. */
  saved: number;
  /** Se abre desde la pantalla Cartilla: lo que se guarda para ella regresa ahí. */
  fromCard?: boolean;
  children: ReactNode;
}) {
  const t = getMessages().health;
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("vaccine");
  /** Las pestañas ya vistas quedan montadas: lo escrito no se pierde al cambiar ni al cerrar sin querer. */
  const [seen, setSeen] = useState<readonly Tab[]>([]);
  const [documentKind, setDocumentKind] = useState<DocumentKind>("prescription");
  /** Cambia al guardar o cancelar: los formularios empiezan de cero. */
  const [session, setSession] = useState(0);
  const [known, setKnown] = useState(saved);

  const finish = () => {
    setOpen(false);
    setSeen([]);
    setSession((value) => value + 1);
  };
  if (known !== saved) {
    setKnown(saved);
    finish();
  }

  const show = (next: Tab) => {
    setTab(next);
    setSeen((list) => (list.includes(next) ? list : [...list, next]));
  };
  const openWindow: Open = (next, kind) => {
    if (kind) setDocumentKind(kind);
    show(next);
    setOpen(true);
    return true;
  };

  const openLatest = useEffectEvent(openWindow);
  useEffect(() => {
    const mine = { animalId, open: (tab: Tab) => openLatest(tab) };
    shown = mine;
    return () => {
      if (shown === mine) shown = null;
    };
  }, [animalId]);

  // Antes de que el enlace cambie de pantalla.
  const onClickCapture = (event: MouseEvent) => {
    if (!isPlainClick(event)) return;
    const href = event.target instanceof Element ? event.target.closest("a")?.getAttribute("href") : null;
    const base = `/mis-mascotas/${animalId}/`;
    if (!href?.startsWith(base)) return;
    const path = href.slice(base.length);
    if (ownWindows[path]?.(animalId)) return event.preventDefault();
    const next = tabOf(path);
    if (next && openWindow(next)) event.preventDefault();
  };

  const form = (kind: Tab, hidden: boolean) =>
    kind === "document" ? (
      <DocumentForm
        key={documentKind}
        look="tabs"
        animalId={animalId}
        name={name}
        today={today}
        hasCard={documents.hasCard}
        initialKind={documentKind}
        links={documents.links}
        initialLink=""
        fromCard={fromCard}
        placeholders={documents.placeholders}
        cancel={finish}
        onSaved={finish}
        hidden={hidden}
      />
    ) : kind === "visit" ? (
      <VisitForm look="tabs" animalId={animalId} today={today} vets={vets} initial={{ questions }} cancel={finish} onSaved={finish} hidden={hidden} />
    ) : (
      <HealthForm
        look="tabs"
        kind={kind}
        action={fromCard && kind === "vaccine" ? recordVaccineHere.bind(null, animalId) : recordHealth.bind(null, animalId, kind)}
        today={today}
        aid={aid}
        previousWeight={previousWeight}
        cancel={finish}
        hidden={hidden}
      />
    );

  return (
    <WindowContext value={openWindow}>
      <div className={styles.around} onClickCapture={onClickCapture}>
        {children}
      </div>
      <Sheet
        open={open}
        wide
        kicker={t.registerFor}
        title={name}
        lead={<PetPhoto id={animalId} name={name} url={photoUrl} className={sheetFace} />}
        onClose={() => setOpen(false)}
      >
        <Carved as="div" className={styles.fold}>
          <div data-tabs role="group" aria-label={t.registerTitle} className={styles.tabs}>
            {options.map(({ kind, icon, path }) => {
              const { label } = t.kinds[kind];
              const content = (
                <>
                  <Icon name={icon} />
                  <span>{label}</span>
                </>
              );
              return kind === "diary" || kind === "food" || kind === "routine" ? (
                <Link
                  key={kind}
                  href={`/mis-mascotas/${animalId}/${path}`}
                  className={styles.tab}
                  aria-label={label}
                  onClick={(event) => {
                    openHere(event, animalId, path);
                    if (event.defaultPrevented) setOpen(false);
                  }}
                >
                  {content}
                </Link>
              ) : kind === "treatment" ? (
                <Link key={kind} href={`/mis-mascotas/${animalId}/${path}`} className={styles.tab} aria-label={label}>
                  {content}
                </Link>
              ) : (
                <button key={kind} type="button" className={styles.tab} aria-label={label} aria-pressed={tab === kind} onClick={() => show(kind)}>
                  {content}
                </button>
              );
            })}
          </div>
          <div className={styles.body}>
            {TABS.filter((kind) => seen.includes(kind)).map((kind) => (
              <div key={`${session}${kind}`} hidden={tab !== kind} className={`${styles.panel} enter`}>
                {form(kind, tab !== kind)}
              </div>
            ))}
            <p className={styles.disclaimer}>{tab === "visit" ? getMessages().visits.form.note : t.disclaimer}</p>
          </div>
        </Carved>
      </Sheet>
    </WindowContext>
  );
}
