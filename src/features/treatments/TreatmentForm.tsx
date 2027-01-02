"use client";

import Link from "next/link";
import { type KeyboardEvent, startTransition, type SubmitEvent, useActionState, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, FormField } from "@/design-system/patterns";
import { Button, DatePicker, Input, RadioGroup, Select, Textarea } from "@/design-system/primitives";
import { SheetFoot } from "@/features/documents/Sheet";
import { Boxes, Picks } from "@/features/forms/Boxes";
import { VetPanel } from "@/features/forms/BoxPanels";
import { Extras } from "@/features/forms/Extras";
import { FormMessage } from "@/features/forms/FormMessage";
import columns from "@/features/forms/Columns.module.css";
import phrase from "@/features/forms/Phrase.module.css";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { TreatmentFormState } from "./actions";
import { formatDayLong, formatDayMonthShort, formatTime } from "./format";
import {
  addDays,
  defaultTimes,
  INTERVALS,
  intervalTimes,
  parseTreatmentForm,
  readTreatmentForm,
  ROUTES,
  type TreatmentField,
  type TreatmentFormValues,
  UNITS,
} from "./schemas";
import styles from "./TreatmentForm.module.css";
import { TreatmentSummary } from "./TreatmentSummary";
import { HoursArc } from "./HoursArc";

/** Horas del día cada 15 minutos, para las listas de hora (el control nativo está vetado). */
const TIME_OPTIONS = Array.from({ length: 96 }, (_, n) => {
  const value = `${String(Math.floor(n / 4)).padStart(2, "0")}:${String((n % 4) * 15).padStart(2, "0")}`;
  return { value, label: formatTime(value) };
});
/** Duraciones de un toque; el resto, con «Otro número» o «Hasta una fecha». */
const QUICK_DAYS = ["5", "7", "10", "14"];
/** Cada cuántas horas, con un toque; las demás, en «Otro tiempo». */
const QUICK_INTERVALS = ["4", "6", "8", "12", "24", "48"];
const WEEKDAY_COUNTS = ["1", "2", "3", "4"];

const RHYTHM_ICONS = { "1": "sun", "2": "repeat", "3": "repeat", interval: "history", weekdays: "calendar", more: "plus" } as const;
type Rhythm = keyof typeof RHYTHM_ICONS;
const RHYTHMS = Object.keys(RHYTHM_ICONS) as Rhythm[];

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase("es-MX") === b.trim().toLocaleLowerCase("es-MX");

export type TreatmentFormProps = {
  /** Server Action ligada al animal (y al tratamiento que reemplaza, si lo hay). */
  action: (state: TreatmentFormState, formData: FormData) => Promise<TreatmentFormState>;
  animalId: string;
  /** «Hoy» de la persona (AAAA-MM-DD). */
  today: string;
  /** Tratamientos activos del animal, para avisar si se repite el medicamento. */
  active: readonly { id: string; medication: string }[];
  /** Datos precargados («Cambiar horario»). */
  initialValues?: TreatmentFormValues;
  /** Nombre del tratamiento que se terminará al activar este. */
  replacesName?: string;
  /** Está en una ventana que muestra otra cosa: tampoco se ve su botón. */
  hidden?: boolean;
};

/**
 * Registrar un tratamiento (maqueta aprobada el 1 ene 2027): todo a la vista,
 * cada dato en su cuadro y ya con lo más común. Al activarlo se pasa a su
 * página; Next conserva montada esta, así que al irse vuelve a empezar de cero.
 */
export function TreatmentForm(props: TreatmentFormProps) {
  const [session, setSession] = useState(0);
  const sent = useRef(false);
  useLayoutEffect(
    () => () => {
      if (!sent.current) return;
      sent.current = false;
      setSession((value) => value + 1);
    },
    [],
  );
  return (
    <Fields
      key={session}
      {...props}
      markSent={(value) => {
        sent.current = value;
      }}
    />
  );
}

type Problem = { status: "idle" | "error"; message?: string; fieldErrors?: Partial<Record<TreatmentField, string>> };

function Fields({ action: submit, animalId, today, active, initialValues, replacesName, hidden = false, markSent }: TreatmentFormProps & { markSent: (sent: boolean) => void }) {
  const t = getMessages().treatments;
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const start: Required<TreatmentFormValues> = {
    medication: "",
    doseAmount: "1",
    doseUnit: "tablet",
    doseUnitOther: "",
    route: "",
    prescribedBy: "",
    instructions: "",
    schedule: "times_per_day",
    intervalHours: "8",
    firstTime: "08:00",
    times: defaultTimes(2),
    weekdays: [],
    startsOn: today,
    untilMode: "days",
    durationDays: "7",
    endsOn: "",
    // Lo que no se sabe (viene vacío) se queda como lo más común.
    ...Object.fromEntries(Object.entries(initialValues ?? {}).filter(([, value]) => value !== undefined)),
  };
  const [problem, setProblem] = useState<Problem>({ status: "idle" });
  const [, action, pending] = useActionState(
    async (previous: TreatmentFormState, formData: FormData) => {
      const next = await submit(previous, formData);
      // Si se activó, cambia de página y aquí no se regresa.
      if (next.status === "error") markSent(false);
      setProblem(next);
      return next;
    },
    { status: "idle", attempt: 0 },
  );
  useFocusResult(formRef, problem);
  const errors = problem.fieldErrors ?? {};

  const [values, setValues] = useState(start);
  const set = (change: Partial<typeof start>) => setValues((current) => ({ ...current, ...change }));
  const { medication, doseUnit, schedule, times, weekdays, startsOn, untilMode, durationDays } = values;
  /** «Más veces»: se eligió decir cuántas. */
  const [many, setMany] = useState(times.length > 3);
  const rhythm: Rhythm = schedule === "interval" || schedule === "weekdays" ? schedule : many ? "more" : (String(times.length || 1) as Rhythm);
  const [otherDays, setOtherDays] = useState(!QUICK_DAYS.includes(durationDays));
  /** El calendario guarda su propio valor: cambia al elegir con un toque. */
  const [picker, setPicker] = useState(0);

  const duplicate = active.find((item) => medication.trim() && sameName(item.medication, medication));
  const duration = untilMode === "date" ? "date" : otherDays ? "other" : durationDays;
  const amount = Number(values.doseAmount.replace(",", "."));
  const unitWords = t.unitsLower[doseUnit] ?? ["", ""];
  const tomorrow = addDays(today, 1);

  const changeRhythm = (value: string) => {
    setMany(value === "more");
    if (value === "interval") set({ schedule: value, times: intervalTimes(values.firstTime, Number(values.intervalHours)) });
    else if (value === "weekdays") set({ schedule: value, times: defaultTimes(1) });
    else set({ schedule: "times_per_day", times: defaultTimes(value === "more" ? 4 : Number(value)) });
  };
  const changeInterval = (value: string) => set({ intervalHours: value, times: intervalTimes(values.firstTime, Number(value)) });
  const changeFirst = (value: string) => set({ firstTime: value, times: intervalTimes(value, Number(values.intervalHours)) });
  const changeCount = (value: string) => set({ times: times.length >= Number(value) ? times.slice(0, Number(value)) : defaultTimes(Number(value)) });
  /** De media en media, sin bajar de la media. */
  const step = (by: number) => set({ doseAmount: String(Math.max(0.5, Number(((Number.isFinite(amount) ? amount : 0) + by).toFixed(3)))) });
  const changeDuration = (value: string) => {
    setOtherDays(value === "other");
    set({ untilMode: value === "date" ? "date" : "days", ...(QUICK_DAYS.includes(value) ? { durationDays: value } : {}) });
  };

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const parsed = parseTreatmentForm(readTreatmentForm(data), today);
    if (!parsed.ok) return setProblem({ status: "error", message: t.validation.formTitle, fieldErrors: parsed.fieldErrors });
    markSent(true);
    startTransition(() => action(data));
  };
  // Enter en un campo no activa el tratamiento por descuido.
  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    const target = event.target;
    if (event.defaultPrevented || event.key !== "Enter" || !(target instanceof HTMLInputElement)) return;
    if (target.type !== "checkbox" && target.type !== "radio") event.preventDefault();
  };

  const medicine = (
    <Boxes
      problem={problem}
      boxes={[
        {
          key: "medicine",
          icon: "pill",
          label: t.ask,
          text: medication.trim() && amount > 0 ? medication : "",
          open: true,
          invalid: Boolean(errors.medication ?? errors.doseAmount ?? errors.doseUnitOther),
          panel: (
            <>
              <FormField id={`${id}medication`} label={<span className="visuallyHidden">{t.medication}</span>} error={errors.medication} required>
                {(control) => (
                  <Input {...control} name="medication" maxLength={120} autoComplete="off" placeholder={t.medicationHint} value={medication} onChange={(event) => set({ medication: event.target.value })} />
                )}
              </FormField>
              {duplicate ? (
                <div className="enter">
                  <Alert tone="warning" announce="polite" title={t.duplicate(duplicate.medication)}>
                    <Link href={`/mis-mascotas/${animalId}/tratamientos/${duplicate.id}`}>{t.seeExisting}</Link>
                  </Alert>
                </div>
              ) : null}
              <div>
                <div className={styles.amount}>
                  <button type="button" className={styles.step} aria-label={t.less} disabled={amount <= 0.5} onClick={() => step(-0.5)}>
                    <Icon name="minus" />
                  </button>
                  <label className={styles.number}>
                    <input
                      name="dose_amount"
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={9}
                      aria-label={t.doseAmount}
                      aria-invalid={errors.doseAmount ? true : undefined}
                      aria-describedby={errors.doseAmount ? `${id}amount-error` : undefined}
                      value={values.doseAmount}
                      onChange={(event) => set({ doseAmount: event.target.value })}
                    />
                    <small aria-hidden="true">{t.perDose((doseUnit === "other" ? values.doseUnitOther : amount === 1 ? unitWords[0] : unitWords[1]) ?? "")}</small>
                  </label>
                  <button type="button" className={styles.step} aria-label={t.more} onClick={() => step(0.5)}>
                    <Icon name="plus" />
                  </button>
                </div>
                <ErrorText id={`${id}amount-error`} text={errors.doseAmount} />
              </div>
              <input type="hidden" name="dose_unit" value={doseUnit} />
              <Picks thirds label={t.doseUnit} value={doseUnit} options={UNITS.map((value) => ({ value, label: t.units[value] }))} onPick={(value) => set({ doseUnit: value })} />
              {doseUnit === "other" ? (
                <div className="enter">
                  <FormField id={`${id}unit`} label={t.unitOther} error={errors.doseUnitOther} required>
                    {(control) => (
                      <Input {...control} name="dose_unit_other" maxLength={30} autoComplete="off" placeholder={t.unitOtherPlaceholder} value={values.doseUnitOther} onChange={(event) => set({ doseUnitOther: event.target.value })} />
                    )}
                  </FormField>
                </div>
              ) : null}
            </>
          ),
        },
      ]}
    />
  );

  const timeSelect = (index: number, label: string) => (
    <Select
      key={index}
      id={`${id}time-${index}`}
      name="times"
      aria-label={label}
      options={TIME_OPTIONS}
      value={times[index]}
      onValueChange={(value) => set({ times: times.map((item, n) => (n === index ? value : item)) })}
      aria-invalid={errors.times ? true : undefined}
    />
  );
  const hours = (
    <Boxes
      problem={problem}
      boxes={[
        {
          key: "hours",
          icon: "clock",
          label: t.frequency,
          text: times.length > 0 && (schedule !== "weekdays" || weekdays.length > 0) ? t.rhythms[rhythm] : "",
          open: true,
          invalid: Boolean(errors.times ?? errors.weekdays),
          panel: (
            <>
              <input type="hidden" name="schedule" value={schedule} />
              <RadioGroup
                id={`${id}rhythm`}
                name="rhythm"
                legend={<span className="visuallyHidden">{t.frequency}</span>}
                appearance="boxes"
                defaultValue={rhythm}
                onValueChange={changeRhythm}
                options={RHYTHMS.map((value) => ({ value, label: t.rhythms[value], icon: RHYTHM_ICONS[value] }))}
              />
              {schedule === "interval" ? (
                <div className={`${phrase.stack} enter`}>
                  <input type="hidden" name="interval_hours" value={values.intervalHours} />
                  <Picks thirds label={t.every} value={values.intervalHours} options={QUICK_INTERVALS.map((value) => ({ value, label: t.hours(Number(value)) }))} onPick={changeInterval} />
                  <Extras
                    wide
                    items={[
                      {
                        key: "other",
                        label: t.otherInterval,
                        shown: !QUICK_INTERVALS.includes(values.intervalHours),
                        content: (
                          <FormField id={`${id}interval`} label={t.every}>
                            {(control) => (
                              <Select {...control} options={INTERVALS.map((value) => ({ value: String(value), label: t.intervalOptions[String(value)] ?? "" }))} value={values.intervalHours} onValueChange={changeInterval} />
                            )}
                          </FormField>
                        ),
                      },
                    ]}
                  />
                </div>
              ) : null}
              {schedule === "weekdays" ? (
                <div className={`${phrase.stack} enter`}>
                  <fieldset className={styles.group} aria-describedby={errors.weekdays ? `${id}weekdays-error` : undefined}>
                    <legend className="visuallyHidden">{t.weekdaysLabel}</legend>
                    <div className={styles.weekdays}>
                      {t.weekdayNames.map((name, index) => {
                        const day = String(index + 1);
                        return (
                          <label key={name} className={styles.weekday}>
                            <input
                              type="checkbox"
                              name="weekdays"
                              value={day}
                              aria-label={name}
                              checked={weekdays.includes(day)}
                              onChange={({ target }) => set({ weekdays: target.checked ? [...weekdays, day] : weekdays.filter((item) => item !== day) })}
                            />
                            <span aria-hidden="true">{name.charAt(0)}</span>
                          </label>
                        );
                      })}
                    </div>
                    <ErrorText id={`${id}weekdays-error`} text={errors.weekdays} />
                  </fieldset>
                  <h4 className={phrase.question}>{t.timesPerDayWeekdays}</h4>
                  <Picks small label={t.timesPerDayWeekdays} value={String(times.length)} options={WEEKDAY_COUNTS.map((value) => ({ value, label: value }))} onPick={changeCount} />
                </div>
              ) : null}
              {rhythm === "more" ? (
                <div className="enter">
                  <FormField id={`${id}count`} label={t.timesPerDay}>
                    {(control) => (
                      <Select {...control} options={Array.from({ length: 21 }, (_, n) => ({ value: String(n + 4), label: t.timesPerDayOption(n + 4) }))} value={String(times.length)} onValueChange={changeCount} />
                    )}
                  </FormField>
                </div>
              ) : null}
              <HoursArc animalId={animalId} times={times} />
              {schedule === "interval" ? (
                <>
                  <FormField id={`${id}first`} label={t.firstTime} error={errors.times}>
                    {(control) => <Select {...control} name="first_time" options={TIME_OPTIONS} value={values.firstTime} onValueChange={changeFirst} />}
                  </FormField>
                  {Number(values.intervalHours) <= 24 ? times.map((time) => <input key={time} type="hidden" name="times" value={time} />) : null}
                </>
              ) : (
                <fieldset className={styles.group}>
                  <legend className="visuallyHidden">{t.timesOfDay}</legend>
                  <div className={styles.times}>{times.map((_, index) => timeSelect(index, t.timeN(index + 1)))}</div>
                  <ErrorText id={`${id}times-error`} text={errors.times} />
                </fieldset>
              )}
            </>
          ),
        },
      ]}
    />
  );

  const rest = (
    <Boxes
      problem={problem}
      boxes={[
        {
          key: "starts",
          icon: "calendar",
          label: t.startsOn,
          short: t.boxes.starts,
          text: startsOn === today ? t.boxes.today : startsOn === tomorrow ? t.boxes.tomorrow : startsOn && formatDayLong(startsOn),
          invalid: errors.startsOn !== undefined,
          panel: (finish) => (
            <>
              <Picks
                label={t.startsOn}
                value={startsOn}
                options={[
                  { value: today, label: t.boxes.today },
                  { value: tomorrow, label: t.boxes.tomorrow },
                ]}
                onPick={(day) => {
                  set({ startsOn: day });
                  setPicker((count) => count + 1);
                  finish();
                }}
              />
              <FormField id={`${id}starts`} label={<span className="visuallyHidden">{t.startsOn}</span>} error={errors.startsOn} required>
                {(control) => (
                  <DatePicker key={picker} {...control} name="starts_on" today={today} min={addDays(today, -30)} max={addDays(today, 365)} defaultValue={startsOn} onValueChange={(day) => set({ startsOn: day })} />
                )}
              </FormField>
            </>
          ),
        },
        {
          key: "lasts",
          icon: "calendarCheck",
          label: t.untilLabel,
          short: t.boxes.lasts,
          text: untilMode === "date" ? (values.endsOn ? t.boxes.until(formatDayMonthShort(values.endsOn)) : "") : /^[1-9]\d*$/.test(durationDays) ? t.daysOption(Number(durationDays)) : "",
          invalid: errors.end !== undefined,
          panel: (finish) => (
            <>
              <input type="hidden" name="until_mode" value={untilMode} />
              <Picks
                label={t.untilLabel}
                value={duration}
                options={[
                  ...QUICK_DAYS.map((value) => ({ value, label: t.daysOption(Number(value)) })),
                  { value: "other", label: t.boxes.otherDuration },
                  { value: "date", label: t.boxes.untilDate },
                ]}
                onPick={(value) => {
                  changeDuration(value);
                  if (QUICK_DAYS.includes(value)) finish();
                }}
              />
              {duration === "date" ? (
                <div className="enter">
                  <FormField id={`${id}ends`} label={t.endsOn} error={errors.end} required>
                    {(control) => (
                      <DatePicker {...control} name="ends_on" today={today} min={startsOn || today} max={addDays(startsOn || today, 179)} defaultValue={values.endsOn || undefined} onValueChange={(day) => set({ endsOn: day })} />
                    )}
                  </FormField>
                </div>
              ) : duration === "other" ? (
                <div className="enter">
                  <FormField id={`${id}days`} label={t.days} error={errors.end} required>
                    {(control) => <Input {...control} name="duration_days" inputMode="numeric" autoComplete="off" maxLength={3} value={durationDays} onChange={(event) => set({ durationDays: event.target.value })} />}
                  </FormField>
                </div>
              ) : (
                <input type="hidden" name="duration_days" value={durationDays} />
              )}
            </>
          ),
        },
        {
          key: "route",
          icon: "drop",
          label: t.boxes.routeAsk,
          short: t.boxes.route,
          text: values.route ? (t.routes[values.route as keyof typeof t.routes] ?? "") : "",
          optional: true,
          panel: (finish) => (
            <>
              <input type="hidden" name="route" value={values.route} />
              <Picks
                label={t.boxes.routeAsk}
                value={values.route}
                options={ROUTES.map((value) => ({ value, label: t.routes[value] }))}
                onPick={(value) => {
                  set({ route: value === values.route ? "" : value });
                  finish();
                }}
              />
            </>
          ),
        },
        {
          key: "vet",
          icon: "stethoscope",
          label: t.prescribedBy,
          short: t.boxes.prescribed,
          text: values.prescribedBy.trim(),
          optional: true,
          invalid: errors.prescribedBy !== undefined,
          panel: (finish) => (
            <VetPanel
              id={`${id}vet`}
              name="prescribed_by"
              label={t.prescribedBy}
              placeholder={t.prescribedByPlaceholder}
              value={values.prescribedBy}
              error={errors.prescribedBy}
              onChange={(vet) => set({ prescribedBy: vet })}
              finish={finish}
            />
          ),
        },
      ]}
    />
  );

  return (
    <form ref={formRef} id={id} noValidate className={`${phrase.form} ${columns.form}`} onSubmit={onSubmit} onKeyDown={onKeyDown}>
      {problem.status === "error" ? <FormMessage state={problem} /> : null}
      <div className={columns.columns}>
        <div className={columns.part}>{medicine}</div>
        <div className={columns.part} data-side="end">
          {hours}
        </div>
        <div className={columns.part}>
          {rest}
          <Extras
            items={[
              {
                key: "notes",
                label: t.boxes.addNotes,
                shown: Boolean(start.instructions) || errors.instructions !== undefined,
                content: (
                  <FormField id={`${id}notes`} label={t.instructions} error={errors.instructions}>
                    {(control) => (
                      <Textarea {...control} name="instructions" rows={3} maxLength={2000} placeholder={t.instructionsPlaceholder} value={values.instructions} onChange={(event) => set({ instructions: event.target.value })} />
                    )}
                  </FormField>
                ),
              },
            ]}
          />
        </div>
        <div className={columns.part} data-side="end">
          <TreatmentSummary values={values} today={today} replacesName={replacesName} />
        </div>
      </div>
      <SheetFoot hidden={hidden}>
        <Button type="submit" form={id} loading={pending} loadingLabel={t.activating}>
          {t.activate}
        </Button>
      </SheetFoot>
    </form>
  );
}

function ErrorText({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className={`${styles.error} enter`} data-invalid tabIndex={-1}>
      <Icon name="danger" size="sm" />
      {text}
    </p>
  );
}
