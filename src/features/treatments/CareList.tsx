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

function TreatmentList({ items, today }: { items: readonly Treatment[]; today: string }) {
  return (
    <ul role="list" className={`${styles.list} enterList`}>
      {items.map((item) => (
        <TreatmentCard key={item.id} item={item} today={today} />
      ))}
    </ul>
  );
}

/** «Activos ahora», arriba en la pestaña Salud (maqueta del hito 4). */
export function ActiveCare({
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
  if (active.length > 0) return <TreatmentList items={active} today={today} />;
  return (
    <div className={`${styles.empty} enter`}>
      <TreatmentDot />
      <p className={styles.emptyText}>{t.noneActive}</p>
      {canEdit ? (
        <Link href={`/mis-mascotas/${animalId}/registrar/tratamiento`} className={styles.link}>
          {t.emptyAction}
          <Icon name="arrowRight" size="sm" />
        </Link>
      ) : null}
    </div>
  );
}

/** Tratamientos terminados, dentro del Historial. */
export function FinishedCare({ treatments, today }: { treatments: readonly Treatment[]; today: string }) {
  const finished = treatments.filter((item) => item.status !== "active");
  if (finished.length === 0) return null;
  return (
    <section className={styles.group}>
      <h4 className={styles.groupTitle}>{getMessages().health.history.finishedTreatments}</h4>
      <TreatmentList items={finished} today={today} />
    </section>
  );
}

/** Tratamientos activos (Resumen del perfil o Agenda en escritorio): solo si hay alguno. */
export function ActiveTreatmentsCard({
  treatments,
  today,
  names,
  quiet = false,
}: {
  treatments: readonly Treatment[];
  today: string;
  /** Nombre de cada mascota, cuando se mezclan varias (Agenda). */
  names?: ReadonlyMap<string, string>;
  /** Sin título a la vista en escritorio (Resumen del perfil: la tarjeta ya lo dice). */
  quiet?: boolean;
}) {
  const t = getMessages().treatments;
  const active = treatments.filter((item) => item.status === "active");
  if (active.length === 0) return null;
  return (
    <section className={`${styles.group} enter`} aria-labelledby="summary-treatments-title">
      <h3 id="summary-treatments-title" className={styles.groupTitle} data-quiet={quiet || undefined}>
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
