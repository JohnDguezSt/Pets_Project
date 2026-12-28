import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import { TreatmentDot, treatmentHref } from "@/features/treatments/CareList";
import { lastCivilDay, localParts, progressText } from "@/features/treatments/format";
import type { HealthRecord } from "@/server/health";
import type { Treatment } from "@/server/treatments";
import { ArtDot, EntryRow } from "./EntryRow";
import {
  formatDayInMonth,
  formatRecordDate,
  formatUntil,
  formatWeight,
  historyGroup,
  nextDueText,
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
      data-kind={kind}
      data-voided={voided || undefined}
      data-size={size}
      aria-hidden="true"
    >
      <Icon name={kindIcons[kind]} />
    </span>
  );
}

/** Cuadro blanco con lo último de cada cosa. */
function LatestCard({ href, kind, label, value, meta, text }: {
  href: string;
  kind: HealthRecord["kind"];
  label: string;
  value: string;
  meta: string;
  text?: boolean;
}) {
  return (
    <li>
      <Link href={href} className={styles.latest}>
        <span className={styles.latestIcon} aria-hidden="true">
          <Icon name={kindIcons[kind]} />
        </span>
        <span className={styles.latestLabel}>{label}</span>
        <span className={styles.latestValue} data-clip={text || undefined}>
          {value}
        </span>
        <span className={styles.latestLabel}>{meta}</span>
      </Link>
    </li>
  );
}

/**
 * Resumen de salud del perfil: la próxima vacuna y lo último de cada cosa.
 * Quien puede editar ve además, punteado, lo que falta, con un enlace a
 * registrarlo. Quien solo consulta, sin registros, ve un aviso.
 */
export function HealthSummaryCards({
  animalId,
  summary,
  today,
  canEdit,
  hideEmpty = false,
  vet,
}: {
  animalId: string;
  summary: HealthSummary;
  today: string;
  canEdit: boolean;
  /** Sin registros pero con otra tarjeta arriba (p. ej. tratamientos): no decir «Aún no hay registros». */
  hideEmpty?: boolean;
  /** Su veterinario habitual, después de lo próximo. */
  vet?: ReactNode;
}) {
  const t = getMessages().health;
  const add = t.summary.add;
  const { nextVaccine, lastVaccine, lastWeight, lastNote } = summary;
  const due = nextVaccine?.vaccine?.nextDueOn;
  const register = (slug: string) => `/mis-mascotas/${animalId}/registrar/${slug}`;

  if (!canEdit && !nextVaccine && !lastVaccine && !lastWeight && !lastNote) {
    return hideEmpty ? null : <p className={styles.note}>{t.summary.emptyReadOnly}</p>;
  }

  const shortDate = (record: HealthRecord) =>
    formatRecordDate(record.occurredOn, record.precision, "short");

  return (
    <>
      {nextVaccine?.vaccine && due ? (
        <EntryRow
          href={recordHref(nextVaccine)}
          lead={<ArtDot icon="syringe" />}
          tone="highlight"
          kicker={nextVaccine.vaccine.nextDueSuggested ? t.summary.nextVaccineSuggested : t.summary.nextVaccine}
          title={nextVaccine.vaccine.name}
          tag={formatUntil(due, today).replace(/^./, (letter) => letter.toLocaleUpperCase("es-MX"))}
        >
          {formatRecordDate(due, "day")}
        </EntryRow>
      ) : canEdit ? (
        <EntryRow href={register("vacuna")} lead={<ArtDot icon="syringe" />} tone="add" title={add.nextVaccine.title}>
          {add.nextVaccine.text}
        </EntryRow>
      ) : null}
      {vet}
      {lastVaccine || lastWeight || lastNote ? (
        <ul role="list" className={`${styles.latestList} enterList`}>
          {lastVaccine?.vaccine ? (
            <LatestCard
              href={recordHref(lastVaccine)}
              kind="vaccine"
              label={t.summary.lastVaccine}
              value={lastVaccine.vaccine.name}
              meta={shortDate(lastVaccine)}
            />
          ) : null}
          {lastWeight?.weight ? (
            <LatestCard
              href={`/mis-mascotas/${animalId}/peso`}
              kind="weight"
              label={t.summary.lastWeight}
              value={formatWeight(lastWeight.weight)}
              meta={summary.weights.length >= 3 ? `${shortDate(lastWeight)} · ${t.summary.seeChart}` : shortDate(lastWeight)}
            />
          ) : null}
          {lastNote?.note ? (
            <LatestCard
              href={recordHref(lastNote)}
              kind="note"
              text
              label={t.summary.lastNote}
              value={lastNote.note}
              meta={shortDate(lastNote)}
            />
          ) : null}
        </ul>
      ) : null}
      {canEdit && !lastWeight ? (
        <EntryRow href={register("peso")} lead={<ArtDot icon="weight" />} tone="add" title={add.weight.title}>
          {add.weight.text}
        </EntryRow>
      ) : null}
      {canEdit && !lastNote ? (
        <EntryRow href={register("nota")} lead={<ArtDot icon="stickyNote" />} tone="add" title={add.note.title}>
          {add.note.text}
        </EntryRow>
      ) : null}
    </>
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

/** Historial por mes, lo más reciente arriba: registros y tratamientos terminados. */
export function HistoryList({
  records,
  treatments,
  documented,
  today,
}: {
  records: readonly HealthRecord[];
  /** Los terminados; van en el mes en que terminaron. */
  treatments: readonly Treatment[];
  /** Registros con algún documento adjunto. */
  documented: ReadonlySet<string>;
  today: string;
}) {
  const t = getMessages().health;
  const entries = [
    ...records.map((record) => ({ on: record.occurredOn, precision: record.precision, record, treatment: null })),
    ...treatments.map((treatment) => ({ on: endOf(treatment), precision: "day" as const, record: null, treatment })),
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
    const next = record.vaccine ? nextDueText(record.vaccine) : null;
    const tags = [
      voided ? t.history.voided : record.version > 1 ? t.history.corrected : null,
      next && !voided ? t.history.next(next) : null,
      documented.has(record.id) ? t.history.withDocument : null,
    ].filter((tag) => tag !== null);
    return (
      <EntryRow
        href={recordHref(record)}
        compact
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
            {group.entries.map(({ record, treatment }) => (
              <li key={(record ?? treatment).id}>
                {record ? (
                  row(record)
                ) : (
                  <EntryRow
                    href={treatmentHref(treatment)}
                    compact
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
