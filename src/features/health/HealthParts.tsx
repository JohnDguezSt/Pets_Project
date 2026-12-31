import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import { TreatmentDot, treatmentHref } from "@/features/treatments/CareList";
import { lastCivilDay, localParts, progressText } from "@/features/treatments/format";
import type { HealthRecord } from "@/server/health";
import { FoodRow } from "@/features/feeding/FoodRow";
import type { FeedingPlan } from "@/server/feeding";
import type { Treatment } from "@/server/treatments";
import { ArtDot, EntryRow } from "./EntryRow";
import {
  formatDayInMonth,
  formatRecordDate,
  formatWeight,
  givenText,
  historyGroup,
  nextDueOf,
  nextDueText,
  targetsText,
} from "./format";
import { consultHref, reasonText } from "@/features/consults/consult-view";
import styles from "./Health.module.css";
import { kindIcons } from "./kind-icons";
import type { HealthSummary } from "./summary";

export const recordHref = (record: Pick<HealthRecord, "id" | "animalId" | "kind">) =>
  record.kind === "visit" ? consultHref(record) : (`/mis-mascotas/${record.animalId}/registros/${record.id}` as const);

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className={styles.sectionTitle}>{children}</h3>;
}

/** Círculo de color con el icono del tipo de registro. */
export function KindDot({
  kind,
  voided,
  size,
}: {
  kind: HealthRecord["kind"];
  voided?: boolean;
  size?: "sm" | "lg";
}) {
  return (
    <span
      className={styles.dot}
      data-voided={voided || undefined}
      data-size={size}
      aria-hidden="true"
    >
      <Icon name={kindIcons[kind]} />
    </span>
  );
}

/** Últimos pesos que caben en la línea chica. */
const SPARK_POINTS = 10;

/** El último peso y, con dos o más, cómo ha cambiado. Lleva a su página. */
function WeightCard({ animalId, weights }: { animalId: string; weights: readonly HealthRecord[] }) {
  const t = getMessages().health.summary;
  const [last] = weights;
  if (!last?.weight) return null;
  const points = weights
    .slice(0, SPARK_POINTS)
    .reverse()
    .map((record) => ({ at: Date.parse(record.occurredOn), value: record.weight!.grams }));
  const values = points.map((point) => point.value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const [from, to] = [points[0]!.at, points.at(-1)!.at];
  const place = points.map(({ at, value }, index) => ({
    x: 6 + (to === from ? index / Math.max(points.length - 1, 1) : (at - from) / (to - from)) * 312,
    y: high === low ? 32 : 52 - ((value - low) / (high - low)) * 40,
  }));
  const end = place.at(-1)!;
  return (
    <Link href={`/mis-mascotas/${animalId}/peso`} className={styles.weight}>
      <span className={styles.weightLabel}>
        {t.lastWeight} · {formatRecordDate(last.occurredOn, last.precision, "short")}
      </span>
      <span className={styles.weightRow}>
        <span className={styles.weightValue}>{formatWeight(last.weight)}</span>
        <span className={styles.weightLink}>{weights.length >= 3 ? t.seeChart : t.seeWeights}</span>
      </span>
      {place.length > 1 ? (
        <svg viewBox="0 0 328 64" className={styles.spark} aria-hidden="true">
          <polyline points={place.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")} />
          <circle cx={end.x} cy={end.y} r="6" />
        </svg>
      ) : null}
    </Link>
  );
}

/**
 * El Resumen del perfil: lo que viene (`next`), lo último que se registró y, a
 * un lado si cabe, su peso y su veterinario. Quien puede editar ve además lo que
 * falta, con un enlace a registrarlo. Quien solo consulta, sin registros, ve un aviso.
 */
export function HealthSummaryCards({
  animalId,
  summary,
  canEdit,
  hideEmpty = false,
  next,
  aside,
}: {
  animalId: string;
  summary: HealthSummary;
  canEdit: boolean;
  /** Sin registros pero con algo por venir: no decir «Aún no hay registros». */
  hideEmpty?: boolean;
  next?: ReactNode;
  /** Después de su peso. */
  aside?: ReactNode;
}) {
  const t = getMessages().health.summary;
  const { lastVaccine, lastWeight, lastNote, weights } = summary;
  const register = (slug: string) => `/mis-mascotas/${animalId}/registrar/${slug}`;

  if (!canEdit && !hideEmpty && !lastVaccine && !lastWeight && !lastNote) return <p className={styles.note}>{t.emptyReadOnly}</p>;

  const shortDate = (record: HealthRecord) => formatRecordDate(record.occurredOn, record.precision, "short");

  return (
    <div className={styles.summary}>
      <div className={styles.summaryColumn}>
        {next}
        {lastVaccine?.vaccine ? (
          <EntryRow
            href={recordHref(lastVaccine)}
            lead={<ArtDot icon="syringe" />}
            kicker={t.lastVaccine}
            title={lastVaccine.vaccine.name}
            tag={shortDate(lastVaccine)}
          />
        ) : canEdit ? (
          <EntryRow href={register("vacuna")} lead={<ArtDot icon="syringe" />} tone="add" title={t.add.vaccine.title}>
            {t.add.vaccine.text}
          </EntryRow>
        ) : null}
        {lastNote?.note ? (
          <EntryRow href={recordHref(lastNote)} lead={<ArtDot icon="stickyNote" />} kicker={t.lastNote} title={lastNote.note} text tag={shortDate(lastNote)} />
        ) : null}
      </div>
      <div className={styles.summaryColumn}>
        {lastWeight ? (
          <WeightCard animalId={animalId} weights={weights} />
        ) : canEdit ? (
          <EntryRow href={register("peso")} lead={<ArtDot icon="weight" />} tone="add" title={t.add.weight.title}>
            {t.add.weight.text}
          </EntryRow>
        ) : null}
        {aside}
      </div>
    </div>
  );
}

/** Título y detalle de un registro en una línea del Historial. */
export function describe(record: HealthRecord): {
  title: string;
  meta: string;
  text: boolean;
} {
  const t = getMessages().health;
  const when = formatDayInMonth(record.occurredOn, record.precision);
  const voided =
    record.status === "voided" && record.voidReason
      ? t.voidReasons[record.voidReason].toLocaleLowerCase("es-MX")
      : null;
  switch (record.kind) {
    case "vaccine":
      return {
        title: record.vaccine?.name ?? t.detail.kinds.vaccine,
        meta: [when, voided ?? record.vaccine?.administeredBy]
          .filter(Boolean)
          .join(" · "),
        text: false,
      };
    case "parasite":
      return {
        title: record.parasite ? targetsText(record.parasite.targets) : t.detail.kinds.parasite,
        meta: [when, voided ?? (record.parasite && givenText(record.parasite))].filter(Boolean).join(" · "),
        text: false,
      };
    case "weight":
      return {
        title: record.weight
          ? formatWeight(record.weight)
          : t.detail.kinds.weight,
        meta: [
          when,
          voided ??
            (record.weight ? t.methodsLower[record.weight.method] : null),
        ]
          .filter(Boolean)
          .join(" · "),
        text: false,
      };
    case "note":
      return {
        title: record.note ?? "",
        meta: [when, voided].filter(Boolean).join(" · "),
        text: true,
      };
    case "visit":
      return {
        title: record.visit ? (record.visit.detail ?? reasonText(record.visit.reason)) : t.detail.kinds.visit,
        meta: [when, voided ?? record.visit?.attendedBy].filter(Boolean).join(" · "),
        text: false,
      };
  }
}

/** El día en que terminó un tratamiento. */
const endOf = (item: Treatment) => (item.finishedAt ? localParts(item.finishedAt, item.timeZone).date : lastCivilDay(item));

/** Historial por mes, lo más reciente arriba: registros, tratamientos terminados y lo que comía. */
export function HistoryList({
  animalId,
  records,
  treatments,
  foods = [],
  canEdit = false,
  documented,
  today,
}: {
  animalId: string;
  records: readonly HealthRecord[];
  /** Los terminados; van en el mes en que terminaron. */
  treatments: readonly Treatment[];
  /** Los alimentos de antes; van en el mes en que los dejó. */
  foods?: readonly FeedingPlan[];
  canEdit?: boolean;
  /** Registros con algún documento adjunto. */
  documented: ReadonlySet<string>;
  today: string;
}) {
  const t = getMessages().health;
  const entries = [
    ...records.map((record) => ({ on: record.occurredOn, precision: record.precision, record, treatment: null, food: null })),
    ...treatments.map((treatment) => ({ on: endOf(treatment), precision: "day" as const, record: null, treatment, food: null })),
    ...foods.map((food) => ({ on: food.endedOn ?? food.startedOn ?? today, precision: "day" as const, record: null, treatment: null, food })),
  ].sort((a, b) => b.on.localeCompare(a.on));
  const groups: { key: string; label: string; entries: typeof entries }[] = [];
  for (const entry of entries) {
    const group = historyGroup(entry.on, entry.precision);
    const last = groups.at(-1);
    if (last?.key === group.key) last.entries.push(entry);
    else groups.push({ ...group, entries: [entry] });
  }

  const row = (record: HealthRecord) => {
    const voided = record.status === "voided";
    const { title, meta, text } = describe(record);
    const due = nextDueOf(record);
    const next = due && nextDueText(due);
    const tags = [
      voided ? t.history.voided : record.version > 1 ? t.history.corrected : null,
      next && !voided ? t.history.next(next) : null,
      documented.has(record.id) ? t.history.withDocument : null,
    ].filter((tag) => tag !== null);
    return (
      <EntryRow
        href={recordHref(record)}
        lead={<KindDot kind={record.kind} voided={voided} size="sm" />}
        kicker={t.detail.kinds[record.kind]}
        title={title}
        text={text}
        voided={voided}
      >
        <span className={styles.meta}>
          {meta}
          {tags.map((tag) => (
            <span key={tag} className={styles.badge}>
              {tag}
            </span>
          ))}
        </span>
      </EntryRow>
    );
  };

  return (
    <div className={`${styles.history} enterList`}>
      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`mes-${group.key}`}>
          <h4 id={`mes-${group.key}`} className={styles.monthTitle}>
            {group.label}
          </h4>
          <ul role="list" className={styles.month}>
            {group.entries.map(({ record, treatment, food }) => (
              <li key={(record ?? treatment ?? food).id}>
                {record ? (
                  row(record)
                ) : food ? (
                  <FoodRow petId={animalId} plan={food} canEdit={canEdit} />
                ) : (
                  <EntryRow
                    href={treatmentHref(treatment)}
                    lead={<TreatmentDot size="sm" />}
                    kicker={t.detail.kinds.treatment}
                    title={treatment.medication}
                  >
                    {progressText(treatment, today)}
                  </EntryRow>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
