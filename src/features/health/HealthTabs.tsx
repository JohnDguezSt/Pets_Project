"use client";

import { Activity, type KeyboardEvent, type ReactNode, startTransition, useId, useRef, useState } from "react";
import type { IconName } from "@/design-system/icons";
import { Carved, Chips, SwapMotion } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./Health.module.css";

export type HistoryFilter = "todo" | "consultas" | "vacunas" | "peso" | "notas" | "tratamientos";

const FILTERS: readonly { value: HistoryFilter; icon?: IconName }[] = [
  { value: "todo" },
  { value: "consultas", icon: "stethoscope" },
  { value: "vacunas", icon: "syringe" },
  { value: "peso", icon: "weight" },
  { value: "notas", icon: "stickyNote" },
  { value: "tratamientos", icon: "pill" },
];

export type View = "summary" | "health" | "photos" | "documents";

const ALL_VIEWS: readonly View[] = ["summary", "health", "photos", "documents"];
const SLUG: Record<View, string | null> = { summary: null, health: "salud", photos: "fotos", documents: "documentos" };

/**
 * Resumen / Salud / Fotos / Documentos dentro del perfil: cambian el contenido
 * ahí mismo, sin ir a otra página. La pestaña elegida queda unida al bloque
 * (`Carved` la dibuja y la desliza). Son pestañas ARIA con flechas; la vista se
 * guarda en la dirección (?vista=salud|fotos|documentos) para que «volver»
 * regrese a ella.
 */
export function HealthTabs({
  initial,
  arrival,
  summary,
  care,
  history,
  emptyHistory,
  photos,
  documents,
  action,
  ad,
}: {
  initial: View;
  /** Cambia cuando se llega de nuevo al perfil (p. ej. tras agregar una foto): entonces manda `initial`. */
  arrival: string;
  /** null: sin pestaña «Resumen». */
  summary: ReactNode | null;
  /** Tratamientos activos; null si ya no puede haberlos: falleció o fue adoptada. */
  care: ReactNode | null;
  /** El Historial ya filtrado por cada tipo (lo arma el servidor); sin los que no aplican. */
  history: Partial<Record<HistoryFilter, ReactNode>>;
  /** Lo que va en lugar del Historial cuando aún no hay nada. */
  emptyHistory: ReactNode | null;
  /** Su galería (cumpleaños, primer año y más fotos). */
  photos: ReactNode;
  /** Cartilla, recetas y estudios. */
  documents: ReactNode;
  /** «Registrar», arriba a la derecha en escritorio; en celular y tableta está en el «+» del menú. */
  action?: ReactNode;
  /** Publicidad, al final de cualquier pestaña. */
  ad?: ReactNode;
}) {
  const t = getMessages().health;
  const uid = useId();
  const views = summary === null ? ALL_VIEWS.slice(1) : ALL_VIEWS;
  const first = views.includes(initial) ? initial : "health";
  const [view, setView] = useState<View>(first);
  // Next conserva el perfil montado entre visitas; sin esto se quedaría en la pestaña anterior.
  const [arrived, setArrived] = useState(arrival);
  if (arrived !== arrival) {
    setArrived(arrival);
    setView(first);
  }
  const [filter, setFilter] = useState<HistoryFilter>("todo");
  const tabs = useRef<Record<View, HTMLButtonElement | null>>({ summary: null, health: null, photos: null, documents: null });

  const choose = (next: View, focus = false) => {
    startTransition(() => setView(next));
    if (focus) tabs.current[next]?.focus();
    const url = new URL(window.location.href);
    url.searchParams.delete("aviso");
    const slug = SLUG[next];
    if (slug) url.searchParams.set("vista", slug);
    else url.searchParams.delete("vista");
    window.history.replaceState(null, "", url);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const index = views.indexOf(view);
      const last = views.length - 1;
      const target =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? last
            : event.key === "ArrowRight"
              ? (index + 1) % views.length
              : (index + last) % views.length;
      choose(views[target] ?? "summary", true);
    }
  };

  const tab = (value: View, label: string) => (
    <button
      type="button"
      role="tab"
      id={`${uid}${value}-tab`}
      ref={(el) => {
        tabs.current[value] = el;
      }}
      aria-selected={view === value}
      aria-controls={`${uid}${value}-panel`}
      tabIndex={view === value ? 0 : -1}
      className={styles.tab}
      onClick={() => choose(value)}
      onKeyDown={onKeyDown}
    >
      {label}
    </button>
  );

  const panel = (value: View, content: ReactNode) => (
    <Activity mode={view === value ? "visible" : "hidden"}>
      <SwapMotion>
        <div role="tabpanel" id={`${uid}${value}-panel`} aria-labelledby={`${uid}${value}-tab`} className={styles.panel}>
          {content}
        </div>
      </SwapMotion>
    </Activity>
  );

  return (
    <Carved as="div" className={styles.fold}>
      <div role="tablist" aria-label={t.sections} data-tabs="" className={styles.tabs}>
        {summary === null ? null : tab("summary", t.summaryTab)}
        {tab("health", t.healthTab)}
        {tab("photos", getMessages().gallery.tab)}
        {tab("documents", getMessages().documents.tab)}
      </div>
      {action ? <div className={styles.action}>{action}</div> : null}

      <div className={styles.body}>
        {summary === null ? null : panel("summary", summary)}
        {panel(
          "health",
          <>
            {care}
            <h3 id="historial" className={styles.sectionTitle}>
              {t.historyTitle}
            </h3>
            {emptyHistory ?? (
              <>
                <Chips
                  label={t.history.filterLabel}
                  options={FILTERS.filter((option) => option.value in history).map((option) => ({
                    ...option,
                    label: t.history.filters[option.value],
                  }))}
                  value={filter}
                  onChange={setFilter}
                />
                <SwapMotion key={filter}>{history[filter]}</SwapMotion>
              </>
            )}
          </>,
        )}
        {panel("photos", photos)}
        {panel("documents", documents)}
        {ad}
      </div>
    </Carved>
  );
}
