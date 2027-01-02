"use client";

import { createContext, type MouseEvent, type ReactNode, use, useEffect, useEffectEvent, useState } from "react";
import type { SelectItem } from "@/design-system/primitives";
import type { DocumentKind } from "@/domain/documents/documents";
import { DocumentForm } from "@/features/documents/DocumentForm";
import { SheetBack } from "@/features/documents/Sheet";
import { ActionGrid } from "@/features/register/RegisterActions";
import { createTreatment } from "@/features/treatments/actions";
import { TreatmentForm } from "@/features/treatments/TreatmentForm";
import { VisitForm } from "@/features/visits/VisitForm";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import type { Veterinarian } from "@/server/veterinarians";
import { recordHealth, recordVaccineHere } from "./actions";
import { HealthForm } from "./HealthForm";
import { isPlainClick, offerHere, type OpenRegister, ownWindows, type Tab, tabOf } from "./open-here";
import styles from "./RegisterWindow.module.css";
import type { VaccineAid } from "./vaccine-aid";
import type { PastWeight } from "./WeightDial";

const WindowContext = createContext<OpenRegister | null>(null);

/** Abre la ventana de registro si hay una en la pantalla; si devuelve false, quien llama sigue con sus páginas. */
export const useRegisterWindow = (): OpenRegister => use(WindowContext) ?? (() => false);

const TABS: readonly Tab[] = ["visit", "vaccine", "parasite", "treatment", "weight", "document"];
const isTab = (kind: string): kind is Tab => (TABS as readonly string[]).includes(kind);

/**
 * Registrar sin salir del perfil (maqueta aprobada el 31 dic 2026): primero
 * «¿Qué quieres registrar?» y luego sus cuadros, en la misma ventana. Comida,
 * rutina y diario abren la suya; la ficha, su página. Los enlaces a
 * esas pantallas siguen siendo enlaces (sirven en otra pestaña del navegador);
 * al tocarlos aquí, abren la ventana.
 */
export function RegisterWindow({
  animalId,
  name,
  photoUrl,
  today,
  aid,
  pastWeights,
  documents,
  vets,
  questions,
  active,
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
  /** Sus pesos, del más reciente al más antiguo. */
  pastWeights: readonly PastWeight[];
  documents: { hasCard: boolean; links: SelectItem[]; placeholders: Record<DocumentKind, string> };
  /** Los de la persona, para la cita. */
  vets: readonly Veterinarian[];
  /** Lo que marcó para preguntar, para la cita. */
  questions: readonly string[];
  /** Sus tratamientos activos, para avisar si se repite uno. */
  active: readonly { id: string; medication: string }[];
  /** Cuántos registros tiene: al cambiar, lo que se escribió ya se guardó. */
  saved: number;
  /** Se abre desde la pantalla Cartilla: lo que se guarda para ella regresa ahí. */
  fromCard?: boolean;
  children: ReactNode;
}) {
  const t = getMessages().health;
  const [open, setOpen] = useState(false);
  /** null: se está eligiendo qué registrar. */
  const [tab, setTab] = useState<Tab | null>(null);
  /** Los formularios ya vistos quedan montados: lo escrito no se pierde al elegir otro. */
  const [seen, setSeen] = useState<readonly Tab[]>([]);
  const [documentKind, setDocumentKind] = useState<DocumentKind>("prescription");
  /** Cambia al guardar: los formularios empiezan de cero. */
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

  const show = (next: Tab | null) => {
    setTab(next);
    if (next) setSeen((list) => (list.includes(next) ? list : [...list, next]));
  };
  const openWindow: OpenRegister = (next, kind) => {
    if (kind) setDocumentKind(kind);
    show(next);
    setOpen(true);
    return true;
  };

  const openLatest = useEffectEvent(openWindow);
  useEffect(() => offerHere(animalId, (next) => openLatest(next)), [animalId]);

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
        animalId={animalId}
        name={name}
        today={today}
        hasCard={documents.hasCard}
        initialKind={documentKind}
        links={documents.links}
        initialLink=""
        fromCard={fromCard}
        placeholders={documents.placeholders}
        onSaved={finish}
        hidden={hidden}
      />
    ) : kind === "visit" ? (
      <VisitForm animalId={animalId} today={today} vets={vets} initial={{ questions }} onSaved={finish} hidden={hidden}>
        <p className={styles.disclaimer}>{getMessages().visits.form.note}</p>
      </VisitForm>
    ) : kind === "treatment" ? (
      <TreatmentForm action={createTreatment.bind(null, animalId, null, null)} animalId={animalId} today={today} active={active} hidden={hidden} />
    ) : (
      <HealthForm
        kind={kind}
        action={fromCard && kind === "vaccine" ? recordVaccineHere.bind(null, animalId) : recordHealth.bind(null, animalId, kind)}
        today={today}
        aid={aid}
        pastWeights={pastWeights}
        hidden={hidden}
      >
        {kind === "vaccine" ? <p className={styles.disclaimer}>{t.disclaimer}</p> : null}
      </HealthForm>
    );

  return (
    <WindowContext value={openWindow}>
      <div className={styles.around} onClickCapture={onClickCapture}>
        {children}
      </div>
      <PetSheet
        open={open}
        wide={tab === "treatment" ? "extra" : true}
        petId={animalId}
        art={tab && tab !== "note" ? tab : undefined}
        title={tab ? t.windowTitles[tab](name) : t.registerTitle}
        lead={tab ? <SheetBack label={getMessages().home.quickActions.back} onClick={() => show(null)} /> : undefined}
        onClose={() => setOpen(false)}
      >
        <div hidden={tab !== null} className={`${styles.panel} enter`}>
          <ActionGrid
            animals={[{ id: animalId, name, photoUrl }]}
            here={isTab}
            onPick={(action) => {
              if (isTab(action.kind)) show(action.kind);
            }}
          />
        </div>
        {TABS.filter((kind) => seen.includes(kind)).map((kind) => (
          <div key={`${session}${kind}`} hidden={tab !== kind} className={`${styles.panel} enter`}>
            {form(kind, tab !== kind)}
          </div>
        ))}
      </PetSheet>
    </WindowContext>
  );
}
