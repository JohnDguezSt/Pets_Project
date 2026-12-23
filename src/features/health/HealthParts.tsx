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

/** Tarjeta punteada de lo que falta: dice qué hacer y abre el formulario (maqueta, sección 17). */
function AddCard({ href, icon, label, value, meta }: { href: string; icon: IconName; label: string; value: string; meta: string }) {
  return (
    <li>
      <Link href={href} className={styles.card} data-add="">
        <span className={styles.dot} data-voided="" aria-hidden="true">
          <Icon name={icon} />
        </span>
        <span className={styles.cardText}>
          <span className={styles.cardLabel}>{label}</span>
          <span className={styles.cardValue}>{value}</span>
          <span className={styles.cardMeta}>{meta}</span>
        </span>
        <Icon name="plus" className={styles.chevron} />
      </Link>
    </li>
  );
}

/**
 * Resumen de salud del perfil (maqueta, secciones 14 y 17). Primero lo
 * registrado; quien puede editar ve además, punteado, lo que falta (vacuna,
 * próxima fecha, peso, tratamiento) con un enlace a registrarlo. Quien solo
 * consulta, sin registros, ve un aviso.
 */
export function HealthSummaryCards({
  animalId,
  summary,
  today,
  canEdit,
  hideEmpty = false,
  hasTreatment = false,
}: {
  animalId: string;
  summary: HealthSummary;
  today: string;
  canEdit: boolean;
  /** Sin registros pero con otra tarjeta arriba (p. ej. tratamientos): no decir «Aún no hay registros». */
  hideEmpty?: boolean;
  /** Ya hay un tratamiento activo (se muestra arriba): no invitar a agregar otro. */
  hasTreatment?: boolean;
}) {
  const t = getMessages().health;
  const add = t.summary.add;
  const { nextVaccine, lastVaccine, lastWeight, lastNote } = summary;
  const register = (slug: string) => `/mis-mascotas/${animalId}/registrar/${slug}`;

  if (!canEdit && !nextVaccine && !lastVaccine && !lastWeight && !lastNote) {
    if (hideEmpty) return null;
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
    <ul role="list" className={`${styles.summary} enterList`}>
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
      {canEdit && !lastVaccine ? <AddCard href={register("vacuna")} icon="syringe" {...add.vaccine} /> : null}
      {canEdit && lastVaccine && !nextVaccine?.vaccine?.nextDueOn ? (
        <AddCard href={register("vacuna")} icon="calendar" {...add.nextVaccine} />
      ) : null}
      {canEdit && !lastWeight ? <AddCard href={register("peso")} icon="weight" {...add.weight} /> : null}
      {canEdit && !hasTreatment ? <AddCard href={register("tratamiento")} icon="pill" {...add.treatment} /> : null}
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
export function HistoryList({
  records,
  documented,
}: {
  records: readonly HealthRecord[];
  /** Registros con algún documento adjunto. */
  documented: ReadonlySet<string>;
}) {
  const t = getMessages().health;
  const groups: { key: string; label: string; records: HealthRecord[] }[] = [];
  for (const record of records) {
    const group = historyGroup(record.occurredOn, record.precision);
    const last = groups.at(-1);
    if (last?.key === group.key) last.records.push(record);
    else groups.push({ ...group, records: [record] });
  }

  return (
    <div className={`${styles.history} enterList`}>
      {groups.map((group) => (
        <section
          key={group.key}
          className={styles.month}
          aria-labelledby={`mes-${group.key}`}
        >
          <h4 id={`mes-${group.key}`} className={styles.monthTitle}>
            {group.label}
          </h4>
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
                      {voided || record.version > 1 || (next && !voided) || documented.has(record.id) ? (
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
                          {documented.has(record.id) ? (
                            <span className={styles.badge} data-tone="document">
                              {t.detail.withDocument}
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
