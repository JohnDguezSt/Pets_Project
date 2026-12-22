import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import type { Treatment } from "@/server/treatments";
import { formatSchedule, plannedDoses, progressText } from "./format";
import styles from "./Care.module.css";

export const treatmentHref = (item: Pick<Treatment, "id" | "animalId">) =>
  `/mis-mascotas/${item.animalId}/tratamientos/${item.id}` as const;

/** Círculo teal claro con la pastilla (color del tratamiento, decisión D7). */
export function TreatmentDot({ finished, size }: { finished?: boolean; size?: "sm" }) {
  return (
    <span className={styles.dot} data-finished={finished || undefined} data-size={size} aria-hidden="true">
      <Icon name="pill" />
    </span>
  );
}

/** Barra de avance: tomas dadas de las programadas (sin canceladas). */
export function Progress({ item, today }: { item: Treatment; today: string }) {
  const total = plannedDoses(item);
  const percent = total === 0 ? 0 : Math.round((item.given / total) * 100);
  return (
    <div className={styles.progress}>
      <span className={styles.bar} aria-hidden="true">
        <span className={styles.fill} style={{ inlineSize: `${percent}%` }} />
      </span>
      <span className={styles.progressText}>{progressText(item, today)}</span>
    </div>
  );
}

function TreatmentCard({ item, today, animalName }: { item: Treatment; today: string; animalName?: string }) {
  const finished = item.status !== "active";
  return (
    <li>
      <Link href={treatmentHref(item)} className={styles.card} data-finished={finished || undefined}>
        <span className={styles.head}>
          <TreatmentDot finished={finished} />
          <span className={styles.text}>
            <span className={styles.title}>
              {item.medication}
              {animalName ? ` · ${animalName}` : ""}
            </span>
            <span className={styles.sub}>{formatSchedule(item)}</span>
          </span>
          <Icon name="chevronRight" className={styles.chevron} />
        </span>
        <Progress item={item} today={today} />
      </Link>
    </li>
  );
}

/** Pestaña «Cuidados» del perfil (maqueta, sección 16): activos arriba y terminados abajo. */
export function CareList({
  animalId,
  treatments,
  today,
  canEdit,
}: {
  animalId: string;
  treatments: readonly Treatment[];
  today: string;
  canEdit: boolean;
}) {
  const t = getMessages().treatments.care;
  const active = treatments.filter((item) => item.status === "active");
  const finished = treatments.filter((item) => item.status !== "active");

  if (treatments.length === 0) {
    return (
      <div className={`${styles.empty} enter`}>
        <TreatmentDot />
        <p className={styles.emptyText}>{canEdit ? t.empty : t.emptyReadOnly}</p>
        {canEdit ? (
          <Link href={`/mis-mascotas/${animalId}/registrar/tratamiento`} className={styles.link}>
            {t.emptyAction}
            <Icon name="arrowRight" size="sm" />
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <div className={styles.care}>
      {active.length > 0 ? (
        <section className={styles.group} aria-labelledby={`${animalId}-care-active`}>
          <h3 id={`${animalId}-care-active`} className={styles.groupTitle}>
            {t.active}
          </h3>
          <ul role="list" className={`${styles.list} enterList`}>
            {active.map((item) => (
              <TreatmentCard key={item.id} item={item} today={today} />
            ))}
          </ul>
        </section>
      ) : null}
      {finished.length > 0 ? (
        <section className={styles.group} aria-labelledby={`${animalId}-care-finished`}>
          <h3 id={`${animalId}-care-finished`} className={styles.groupTitle}>
            {t.finished}
          </h3>
          <ul role="list" className={`${styles.list} enterList`}>
            {finished.map((item) => (
              <TreatmentCard key={item.id} item={item} today={today} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** Tratamientos activos (Resumen del perfil o Agenda en escritorio): solo si hay alguno. */
export function ActiveTreatmentsCard({
  treatments,
  today,
  names,
  className,
}: {
  treatments: readonly Treatment[];
  today: string;
  /** Nombre de cada mascota, cuando se mezclan varias (Agenda). */
  names?: ReadonlyMap<string, string>;
  className?: string;
}) {
  const t = getMessages().treatments;
  const active = treatments.filter((item) => item.status === "active");
  if (active.length === 0) return null;
  return (
    <section className={`${styles.group} enter ${className ?? ""}`} aria-labelledby="summary-treatments-title">
      <h3 id="summary-treatments-title" className={styles.groupTitle}>
        {t.summaryActive}
      </h3>
      <ul role="list" className={styles.list}>
        {active.map((item) => (
          <TreatmentCard key={item.id} item={item} today={today} animalName={names?.get(item.animalId)} />
        ))}
      </ul>
    </section>
  );
}
