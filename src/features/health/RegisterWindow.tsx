"use client";

import Link from "next/link";
import { createContext, type MouseEvent, type ReactNode, use, useState } from "react";
import { Icon } from "@/design-system/icons";
import type { SelectItem } from "@/design-system/primitives";
import type { DocumentKind } from "@/domain/documents/documents";
import { isWide } from "@/features/animals/useFormPhoto";
import { DocumentForm } from "@/features/documents/DocumentForm";
import { Sheet } from "@/features/documents/Sheet";
import { getMessages } from "@/i18n";
import { recordHealth } from "./actions";
import { type HealthKind, kindBySlug } from "./form-state";
import { HealthForm } from "./HealthForm";
import { registerOptions } from "./register-options";
import styles from "./RegisterWindow.module.css";

type Tab = HealthKind | "document";
type Open = (tab: Tab, documentKind?: DocumentKind) => boolean;

const WindowContext = createContext<Open | null>(null);

/**
 * Abre la ventana de registro si hay una en la pantalla y cabe (escritorio);
 * si devuelve false, quien llama sigue con su camino del teléfono.
 */
export const useRegisterWindow = (): Open => use(WindowContext) ?? (() => false);

const TABS: readonly Tab[] = ["vaccine", "weight", "note", "document"];
/** El tratamiento va al final: es el único que cambia de página. */
const options = [...registerOptions].sort((a, b) => Number(a.kind === "treatment") - Number(b.kind === "treatment"));

/**
 * Registrar sin salir del perfil (maqueta de escritorio): vacuna, peso, nota y
 * documento en una ventana con pestañas. Los enlaces a esas pantallas siguen
 * siendo enlaces (teléfono, otra pestaña del navegador); en escritorio abren
 * la ventana. El tratamiento conserva su página.
 */
export function RegisterWindow({
  animalId,
  name,
  today,
  suggestions,
  previousWeight,
  documents,
  saved,
  children,
}: {
  animalId: string;
  name: string;
  /** «Hoy» de la persona (AAAA-MM-DD). */
  today: string;
  suggestions: readonly string[];
  /** «El anterior fue 12.1 kg, el 10 de diciembre.» */
  previousWeight?: string;
  documents: { hasCard: boolean; links: SelectItem[]; placeholders: Record<DocumentKind, string> };
  /** Cuántos registros tiene: al cambiar, lo que se escribió ya se guardó. */
  saved: number;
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
    if (!isWide()) return false;
    if (kind) setDocumentKind(kind);
    show(next);
    setOpen(true);
    return true;
  };

  // Antes de que el enlace cambie de pantalla. Con Ctrl, Mayús o el botón central, abre su página como siempre.
  const onClickCapture = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const href = event.target instanceof Element ? event.target.closest("a")?.getAttribute("href") : null;
    const base = `/mis-mascotas/${animalId}/`;
    if (!href?.startsWith(base)) return;
    const path = href.slice(base.length);
    const slug = path.replace(/^registrar\//, "");
    const next = path === "documentos/nuevo" ? "document" : path !== slug && slug in kindBySlug ? kindBySlug[slug as keyof typeof kindBySlug] : null;
    if (next && openWindow(next)) event.preventDefault();
  };

  const form = (kind: Tab) =>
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
        placeholders={documents.placeholders}
        inWindow={{ onCancel: finish, onSaved: finish }}
      />
    ) : (
      <HealthForm
        kind={kind}
        action={recordHealth.bind(null, animalId, kind)}
        today={today}
        suggestions={suggestions}
        inWindow={{ onCancel: finish, previousWeight }}
      />
    );

  return (
    <WindowContext value={openWindow}>
      <div className={styles.around} onClickCapture={onClickCapture}>
        {children}
      </div>
      <Sheet open={open} wide title={t.registerFor(name)} onClose={() => setOpen(false)}>
        <div role="group" aria-label={t.registerTitle} className={styles.tabs}>
          {options.map(({ kind, icon, path }) =>
            kind === "treatment" ? (
              <Link key={kind} href={`/mis-mascotas/${animalId}/${path}`} className={styles.tab}>
                <Icon name={icon} />
                {t.kinds[kind].label}
              </Link>
            ) : (
              <button key={kind} type="button" className={styles.tab} aria-pressed={tab === kind} onClick={() => show(kind)}>
                <Icon name={icon} />
                {t.kinds[kind].label}
              </button>
            ),
          )}
        </div>
        {TABS.filter((kind) => seen.includes(kind)).map((kind) => (
          <div key={`${session}${kind}`} hidden={tab !== kind} className={`${styles.panel} enter`}>
            {form(kind)}
          </div>
        ))}
      </Sheet>
    </WindowContext>
  );
}
