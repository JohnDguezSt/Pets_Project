import Link from "next/link";
import { Icon, type IconName } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import type { HealthRecord } from "@/server/health";
import {
  formatDayInMonth,
  formatRecordDate,
  formatUntil,
  formatWeight,
  historyGroup,
} from "./format";
import styles from "./Health.module.css";
import type { HealthSummary } from "./summary";

const icons: Record<HealthRecord["kind"], IconName> = {
  vaccine: "syringe",
  weight: "weight",
  note: "stickyNote",
};

export const recordHref = (record: Pick<HealthRecord, "id" | "animalId">) =>
  `/mis-mascotas/${record.animalId}/registros/${record.id}` as const;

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
      <Icon name={icons[kind]} />
    </span>
  );
}

/** Pestañas Resumen / Historial del perfil (enlaces entre páginas). */
export function SectionTabs({
  animalId,
  current,
}: {
  animalId: string;
  current: "summary" | "history";
}) {
  const t = getMessages().health;
  return (
    <nav aria-label={t.sections} className={styles.tabs}>
      <Link
        href={`/mis-mascotas/${animalId}`}
        className={styles.tab}
        aria-current={current === "summary" ? "page" : undefined}
      >
        {t.summaryTab}
      </Link>
      <Link
        href={`/mis-mascotas/${animalId}/historial`}
        className={styles.tab}
        aria-current={current === "history" ? "page" : undefined}
      >
        <Icon name="history" />
        {t.historyTab}
      </Link>
    </nav>
  );
}

type CardProps = {
  href: string;
  kind: HealthRecord["kind"];
  label: string;
  value: string;
  meta?: string;
  text?: boolean;
  next?: boolean;
  wide?: boolean;
};

function SummaryCard({
  href,
  kind,
  label,
  value,
  meta,
  text,
  next,
  wide,
}: CardProps) {
  return (
    <li data-wide={wide || undefined}>
      <Link href={href} className={styles.card} data-next={next || undefined}>
        <KindDot kind={kind} />
        <span className={styles.cardText}>
          <span className={styles.cardLabel}>{label}</span>
          <span
            className={`${styles.cardValue} ${text ? styles.clip : ""}`}
            data-text={text || undefined}
          >
            {value}
          </span>
          {meta ? <span className={styles.cardMeta}>{meta}</span> : null}
        </span>
        <Icon name="chevronRight" className={styles.chevron} />
      </Link>
    </li>
  );
}

/**
 * Resumen de salud del perfil (maqueta, sección 14). Solo aparece lo que
 * existe: sin registros, un aviso que invita a registrar.
 */
export function HealthSummaryCards({
  animalId,
  summary,
  today,
  canEdit,
}: {
  animalId: string;
  summary: HealthSummary;
  today: string;
  canEdit: boolean;
}) {
  const t = getMessages().health;
  const { nextVaccine, lastVaccine, lastWeight, lastNote } = summary;

  if (!nextVaccine && !lastVaccine && !lastWeight && !lastNote) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>{t.summary.emptyTitle}</p>
        <p className={styles.emptyText}>
          {canEdit ? t.summary.emptyText : t.summary.emptyReadOnly}
        </p>
      </div>
    );
  }

  const shortDate = (record: HealthRecord) =>
    formatRecordDate(record.occurredOn, record.precision, "short");

  return (
    <ul role="list" className={styles.summary}>
      {nextVaccine?.vaccine?.nextDueOn ? (
        <SummaryCard
          href={recordHref(nextVaccine)}
          kind="vaccine"
          next
          wide
          label={t.summary.nextVaccine}
          value={nextVaccine.vaccine.name}
          meta={`${formatRecordDate(nextVaccine.vaccine.nextDueOn, "day")} · ${formatUntil(nextVaccine.vaccine.nextDueOn, today)}`}
        />
      ) : null}
      {lastVaccine?.vaccine ? (
        <SummaryCard
          href={recordHref(lastVaccine)}
          kind="vaccine"
          label={t.summary.lastVaccine}
          value={lastVaccine.vaccine.name}
          meta={[shortDate(lastVaccine), lastVaccine.vaccine.administeredBy]
            .filter(Boolean)
            .join(" · ")}
        />
      ) : null}
      {lastWeight?.weight ? (
        <SummaryCard
          href={`/mis-mascotas/${animalId}/peso`}
          kind="weight"
          label={t.summary.lastWeight}
          value={formatWeight(lastWeight.weight)}
          meta={[
            shortDate(lastWeight),
            t.methodsLower[lastWeight.weight.method],
            summary.weights.length >= 3 ? t.summary.seeChart : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      ) : null}
      {lastNote?.note ? (
        <SummaryCard
          href={recordHref(lastNote)}
          kind="note"
          wide
          text
          label={t.summary.lastNote}
          value={lastNote.note}
          meta={shortDate(lastNote)}
        />
      ) : null}
    </ul>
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
  }
}

/** Historial por mes, lo más reciente arriba (maqueta, sección 14). */
export function HistoryList({ records }: { records: readonly HealthRecord[] }) {
  const t = getMessages().health;
  const groups: { key: string; label: string; records: HealthRecord[] }[] = [];
  for (const record of records) {
    const group = historyGroup(record.occurredOn, record.precision);
    const last = groups.at(-1);
    if (last?.key === group.key) last.records.push(record);
    else groups.push({ ...group, records: [record] });
  }

  return (
    <div className={styles.history}>
      {groups.map((group) => (
        <section
          key={group.key}
          className={styles.month}
          aria-labelledby={`mes-${group.key}`}
        >
          <h2 id={`mes-${group.key}`} className={styles.monthTitle}>
            {group.label}
          </h2>
          <ul role="list" className={styles.month}>
            {group.records.map((record) => {
              const voided = record.status === "voided";
              const { title, meta, text } = describe(record);
              const next = record.vaccine?.nextDueOn;
              return (
                <li key={record.id}>
                  <Link
                    href={recordHref(record)}
                    className={styles.item}
                    data-voided={voided || undefined}
                  >
                    <KindDot kind={record.kind} voided={voided} size="sm" />
                    <span className={styles.itemText}>
                      <span
                        className={`${styles.itemTitle} ${text ? styles.clip : ""}`}
                        data-text={text || undefined}
                      >
                        {title}
                      </span>
                      <span className={styles.itemMeta}>{meta}</span>
                      {voided || record.version > 1 || (next && !voided) ? (
                        <span className={styles.tags}>
                          {voided ? (
                            <span className={styles.badge} data-tone="voided">
                              {t.history.voided}
                            </span>
                          ) : null}
                          {!voided && record.version > 1 ? (
                            <span className={styles.badge}>
                              {t.history.corrected}
                            </span>
                          ) : null}
                          {next && !voided ? (
                            <span className={styles.badge} data-tone="next">
                              {t.history.next(
                                formatRecordDate(next, "day", "short"),
                              )}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
