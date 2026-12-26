import { Icon } from "@/design-system/icons";
import { Alert } from "@/design-system/patterns";
import { BigNumber } from "@/features/animals/DetailPage";
import { getMessages } from "@/i18n";
import { formatDateShort, formatDayShort, formatDose, formatTime } from "./format";
import { slotsByDay, type TreatmentFormValues } from "./schemas";
import styles from "./TreatmentSummary.module.css";

/** Días que se dibujan; los demás se cuentan. */
const SHOWN = 14;

/** Cómo queda el tratamiento: cuántas tomas, a qué horas y qué días. Va sobre el color del panel. */
export function TreatmentSummary({ values, today, replacesName }: { values: TreatmentFormValues; today: string; replacesName?: string }) {
  const t = getMessages().treatments;
  const days = slotsByDay(values, today) ?? [];
  const total = days.reduce((sum, [, times]) => sum + times.length, 0);
  const times = [...new Set(days.flatMap(([, list]) => list))].sort();
  const amount = Number((values.doseAmount ?? "").replace(",", "."));
  const dose = [amount > 0 ? formatDose(amount, values.doseUnit ?? "tablet", values.doseUnitOther ?? null) : "", t.routesLower[values.route ?? ""] ?? ""];
  return (
    <div className={styles.summary}>
      <div aria-live="polite">
        <BigNumber value={String(total)}>{t.page.dosesTotal(total)}</BigNumber>
      </div>
      <div>
        <h3 className={styles.name}>{values.medication?.trim() || t.page.noName}</h3>
        <p className={styles.dose}>{dose.filter(Boolean).join(", ")}</p>
      </div>
      {total > 0 ? (
        <>
          <ul role="list" className={styles.times} aria-label={t.page.times}>
            {times.map((time) => (
              <li key={time}>
                <Icon name="clock" size="sm" />
                {formatTime(time)}
              </li>
            ))}
          </ul>
          <ul role="list" className={styles.days} aria-label={t.reviewDays}>
            {days.slice(0, SHOWN).map(([date, list]) => (
              <li key={date}>
                <span aria-hidden="true">{formatDayShort(date).split(" ")[0]}</span>
                <b aria-hidden="true">{Number(date.slice(8))}</b>
                <i aria-hidden="true">
                  {list.slice(0, 4).map((time) => (
                    <u key={time} />
                  ))}
                </i>
                <span className="visuallyHidden">
                  {formatDayShort(date)}: {list.map(formatTime).join(", ")}
                </span>
              </li>
            ))}
            {days.length > SHOWN ? (
              <li data-more>
                <b>+{days.length - SHOWN}</b>
                <span>{t.daysSuffix}</span>
              </li>
            ) : null}
          </ul>
          <p>{t.page.span(formatDateShort(days[0]![0]), formatDateShort(days.at(-1)![0]))}</p>
        </>
      ) : (
        <p>{t.page.noDoses}</p>
      )}
      {replacesName ? <Alert tone="warning" title={t.replaceNotice(replacesName)} /> : null}
    </div>
  );
}
