"use client";

import { Activity, type KeyboardEvent, type ReactNode, startTransition, useId, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { SwapMotion } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import styles from "./Health.module.css";

export type HistoryFilter = "todo" | "vacunas" | "peso" | "notas";

const filters: readonly { value: HistoryFilter; icon: IconName | null }[] = [
  { value: "todo", icon: null },
  { value: "vacunas", icon: "syringe" },
  { value: "peso", icon: "weight" },
  { value: "notas", icon: "stickyNote" },
];

export type View = "summary" | "care" | "history" | "photos";

const VIEWS: readonly View[] = ["summary", "care", "history", "photos"];
const SLUG: Record<View, string | null> = { summary: null, care: "cuidados", history: "historial", photos: "fotos" };

/**
 * Resumen / Cuidados / Historial / Fotos dentro del perfil (pedido de Johnatan, 2026-12-18):
 * cambian el contenido ahí mismo, sin ir a otra página. Pestañas ARIA con
 * flechas; la vista se guarda en la dirección (?vista=cuidados|historial|fotos)
 * para que «volver» desde un registro o tratamiento regrese a ella.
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
  hasRecords,
  action,
}: {
  initial: View;
  /** Cambia cuando se llega de nuevo al perfil (p. ej. tras agregar una foto): entonces manda `initial`. */
  arrival: string;
  summary: ReactNode;
  /** Tratamientos activos y terminados (hito 3). */
  care: ReactNode;
  /** El Historial ya filtrado por cada tipo (lo arma el servidor). */
  history: Record<HistoryFilter, ReactNode>;
  /** Su galería (cumpleaños, primer año y más fotos). */
  photos: ReactNode;
  hasRecords: boolean;
  /** «Registrar»: arriba de las pestañas en móvil, a su derecha en escritorio. */
  action?: ReactNode;
}) {
  const t = getMessages().health;
  const uid = useId();
  const [view, setView] = useState<View>(initial);
  // Next conserva el perfil montado entre visitas; sin esto se quedaría en la pestaña anterior.
  const [arrived, setArrived] = useState(arrival);
  if (arrived !== arrival) {
    setArrived(arrival);
    setView(initial);
  }
  const [filter, setFilter] = useState<HistoryFilter>("todo");
  const tabs = useRef<Record<View, HTMLButtonElement | null>>({ summary: null, care: null, history: null, photos: null });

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

  const tab = (value: View, label: string, icon?: IconName) => (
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
      {icon ? <Icon name={icon} /> : null}
      {label}
    </button>
  );

  return (
    <div className={styles.tabsBlock}>
      <div className={styles.tabsRow}>
        {action ? <div className={styles.tabsAction}>{action}</div> : null}
        <div role="tablist" aria-label={t.sections} className={styles.tabs} data-view={view}>
          {tab("summary", t.summaryTab)}
          {tab("care", t.careTab, "pill")}
          {tab("history", t.historyTab, "history")}
          {tab("photos", getMessages().gallery.tab, "images")}
        </div>
      </div>

      <Activity mode={view === "summary" ? "visible" : "hidden"}>
        <SwapMotion>
          <div
            role="tabpanel"
            id={`${uid}summary-panel`}
            aria-labelledby={`${uid}summary-tab`}
            className={styles.panel}
          >
            {summary}
          </div>
        </SwapMotion>
      </Activity>

      <Activity mode={view === "care" ? "visible" : "hidden"}>
        <SwapMotion>
          <div role="tabpanel" id={`${uid}care-panel`} aria-labelledby={`${uid}care-tab`} className={styles.panel}>
            {care}
          </div>
        </SwapMotion>
      </Activity>

      <Activity mode={view === "history" ? "visible" : "hidden"}>
        <SwapMotion>
          <div
            role="tabpanel"
            id={`${uid}history-panel`}
            aria-labelledby={`${uid}history-tab`}
            className={styles.panel}
          >
            {hasRecords ? (
              <div role="group" aria-label={t.history.filterLabel} className={styles.filters}>
                {filters.map((option) => (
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
            <SwapMotion key={filter}>
              {history[filter]}
            </SwapMotion>
          </div>
        </SwapMotion>
      </Activity>

      <Activity mode={view === "photos" ? "visible" : "hidden"}>
        <SwapMotion>
          <div
            role="tabpanel"
            id={`${uid}photos-panel`}
            aria-labelledby={`${uid}photos-tab`}
            className={styles.panel}
          >
            {photos}
          </div>
        </SwapMotion>
      </Activity>
    </div>
  );
}
