"use client";

import { Activity, type KeyboardEvent, type ReactNode, startTransition, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { SwapMotion } from "@/design-system/patterns";
import { useWide } from "@/features/shell/useWide";
import { getMessages } from "@/i18n";
import styles from "./Health.module.css";

export type HistoryFilter = "todo" | "vacunas" | "peso" | "notas" | "tratamientos";

const filters: readonly { value: HistoryFilter; icon: IconName | null }[] = [
  { value: "todo", icon: null },
  { value: "vacunas", icon: "syringe" },
  { value: "peso", icon: "weight" },
  { value: "notas", icon: "stickyNote" },
  { value: "tratamientos", icon: "pill" },
];

export type View = "summary" | "health" | "photos" | "documents";

const VIEWS: readonly View[] = ["summary", "health", "photos", "documents"];
const SLUG: Record<View, string | null> = { summary: null, health: "salud", photos: "fotos", documents: "documentos" };

/**
 * Resumen / Salud / Fotos / Documentos dentro del perfil (maqueta del hito 4,
 * opción A): cambian el contenido ahí mismo, sin ir a otra página. Salud junta
 * lo activo y el Historial. Pestañas ARIA con flechas; la vista se guarda en
 * la dirección (?vista=salud|fotos|documentos) para que «volver» regrese a ella.
 *
 * Movimiento (maqueta, sección 15): la pastilla violeta se desliza a la
 * pestaña elegida y el contenido entra desde el lado mientras el anterior se
 * desvanece (cambios dentro de startTransition para que se animen).
 */
export function HealthTabs({
  initial,
  arrival,
  summary,
  care,
  history,
  photos,
  documents,
  hasRecords,
  action,
  sticky = false,
}: {
  initial: View;
  /** Cambia cuando se llega de nuevo al perfil (p. ej. tras agregar una foto): entonces manda `initial`. */
  arrival: string;
  summary: ReactNode;
  /** Tratamientos activos (hito 3); null si ya no puede haberlos: falleció o fue adoptada. */
  care: ReactNode | null;
  /** El Historial ya filtrado por cada tipo (lo arma el servidor). */
  history: Record<Exclude<HistoryFilter, "tratamientos">, ReactNode> & { tratamientos: ReactNode | null };
  /** Su galería (cumpleaños, primer año y más fotos). */
  photos: ReactNode;
  /** Cartilla, recetas y estudios (hito 4). */
  documents: ReactNode;
  hasRecords: boolean;
  /** «Registrar»: bajo las pestañas en móvil, junto a ellas en escritorio. En móvil, Fotos y Documentos solo tienen su propio botón. */
  action?: ReactNode;
  /** En escritorio se quedan arriba al desplazar (el perfil). */
  sticky?: boolean;
}) {
  const t = getMessages().health;
  const uid = useId();
  const wide = useWide();
  const [view, setView] = useState<View>(initial);
  // Next conserva el perfil montado entre visitas; sin esto se quedaría en la pestaña anterior.
  const [arrived, setArrived] = useState(arrival);
  if (arrived !== arrival) {
    setArrived(arrival);
    setView(initial);
  }
  const [filter, setFilter] = useState<HistoryFilter>("todo");
  const tabs = useRef<Record<View, HTMLButtonElement | null>>({ summary: null, health: null, photos: null, documents: null });
  const bar = useRef<HTMLDivElement>(null);

  // Cada pestaña mide lo que su texto: la pastilla copia el lugar y el ancho de la elegida.
  useLayoutEffect(() => {
    const list = bar.current;
    const chosen = tabs.current[view];
    if (!list || !chosen) return;
    const place = () => {
      if (chosen.offsetWidth === 0) return;
      list.style.setProperty("--pill-start", `${chosen.offsetLeft}px`);
      list.style.setProperty("--pill-size", `${chosen.offsetWidth}px`);
      list.dataset.measured = "";
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(chosen);
    observer.observe(list);
    return () => observer.disconnect();
  }, [view]);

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
      const index = VIEWS.indexOf(view);
      const last = VIEWS.length - 1;
      const target =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? last
            : event.key === "ArrowRight"
              ? (index + 1) % VIEWS.length
              : (index + last) % VIEWS.length;
      choose(VIEWS[target] ?? "summary", true);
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
  const shownFilters = filters.filter((option) => history[option.value] !== null);

  return (
    <div className={styles.tabsBlock}>
      <div className={styles.tabsRow} data-sticky={sticky || undefined}>
        <div ref={bar} role="tablist" aria-label={t.sections} className={styles.tabs}>
          {tab("summary", t.summaryTab)}
          {tab("health", t.healthTab)}
          {tab("photos", getMessages().gallery.tab)}
          {tab("documents", getMessages().documents.tab)}
        </div>
        {action && (wide || view === "summary" || view === "health") ? (
          <SwapMotion>
            <div className={styles.tabsAction}>{action}</div>
          </SwapMotion>
        ) : null}
      </div>

      {panel("summary", summary)}
      {panel(
        "health",
        <>
          {care ? (
            <>
              <h3 className={styles.sectionTitle}>{t.activeTitle}</h3>
              {care}
            </>
          ) : null}
          <h3 id="historial" className={styles.sectionTitle}>
            {t.historyTitle}
          </h3>
          {hasRecords ? (
            <div role="group" aria-label={t.history.filterLabel} className={styles.filters}>
              {shownFilters.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={styles.filter}
                  aria-pressed={filter === option.value}
                  onClick={() => startTransition(() => setFilter(option.value))}
                >
                  {option.icon ? <Icon name={option.icon} /> : null}
                  {t.history.filters[option.value]}
                </button>
              ))}
            </div>
          ) : null}
          <SwapMotion key={filter}>{history[filter]}</SwapMotion>
        </>,
      )}
      {panel("photos", photos)}
      {panel("documents", documents)}
    </div>
  );
}
