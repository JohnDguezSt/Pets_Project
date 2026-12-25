import { Icon } from "@/design-system/icons";
import { ArtDot, EntryRow } from "@/features/health/EntryRow";
import { getMessages } from "@/i18n";
import type { Treatment } from "@/server/treatments";
import { formatSchedule, plannedDoses, progressText } from "./format";
import styles from "./Care.module.css";

export const treatmentHref = (item: Pick<Treatment, "id" | "animalId">) =>
  `/mis-mascotas/${item.animalId}/tratamientos/${item.id}` as const;

/** Círculo claro con la pastilla (color del tratamiento, decisión D7). */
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
    <span className={styles.progress}>
      <span className={styles.bar} aria-hidden="true">
        <span className={styles.fill} style={{ inlineSize: `${percent}%` }} />
      </span>
      <span className={styles.progressText}>{progressText(item, today)}</span>
    </span>
  );
}

/** Los tratamientos activos, cada uno con su avance (Resumen y Salud). Nada si no hay. */
export function ActiveCare({ treatments, today }: { treatments: readonly Treatment[]; today: string }) {
  const active = treatments.filter((item) => item.status === "active");
  if (active.length === 0) return null;
  return (
    <ul role="list" className={`${styles.list} enterList`}>
      {active.map((item) => (
        <li key={item.id}>
          <EntryRow
            href={treatmentHref(item)}
            lead={<ArtDot icon="pill" />}
            kicker={getMessages().treatments.care.active}
            title={item.medication}
          >
            {formatSchedule(item)}
            <Progress item={item} today={today} />
          </EntryRow>
        </li>
      ))}
    </ul>
  );
}

/** Invitación a agregar el primer tratamiento, en Salud. */
export function AddCare({ animalId }: { animalId: string }) {
  const t = getMessages().treatments.care.add;
  return (
    <EntryRow href={`/mis-mascotas/${animalId}/registrar/tratamiento`} lead={<ArtDot icon="pill" />} tone="add" title={t.title}>
      {t.text}
    </EntryRow>
  );
}
