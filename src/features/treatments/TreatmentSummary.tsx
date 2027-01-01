import { Icon } from "@/design-system/icons";
import { Alert } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import { formatDayLong, formatDayShort, formatTime } from "./format";
import { slotsByDay, type TreatmentFormValues } from "./schemas";
import styles from "./TreatmentSummary.module.css";

/** Días que se dibujan; los demás se cuentan. */
const SHOWN = 14;

/** Cómo queda el tratamiento mientras se llena: cuántas tomas, cuándo termina y qué días. */
export function TreatmentSummary({ values, today, replacesName }: { values: TreatmentFormValues; today: string; replacesName?: string }) {
  const t = getMessages().treatments;
  const days = slotsByDay(values, today) ?? [];
  const total = days.reduce((sum, [, times]) => sum + times.length, 0);
  const last = days.at(-1)?.[0];
  return (
    <section className={styles.summary} aria-label={t.result.title}>
      {last ? (
        <>
          <p className={styles.total} aria-live="polite">
            <b>{total}</b>
            <span>
              {t.result.dosesTotal(total)}
              <small>{t.result.ends(formatDayLong(last))}</small>
            </span>
          </p>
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
          </ul>
          {days.length > SHOWN ? (
            <p className={styles.rest}>
              +{days.length - SHOWN} {t.daysSuffix}
            </p>
          ) : null}
        </>
      ) : (
        <p>{t.result.noDoses}</p>
      )}
      {replacesName ? <Alert tone="warning" title={t.replaceNotice(replacesName)} /> : null}
      <p className={styles.warning}>
        <Icon name="bell" />
        {t.reviewWarning}
      </p>
    </section>
  );
}
