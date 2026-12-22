"use client";

import Link from "next/link";
import { flushSync } from "react-dom";
import { type FormEvent, type KeyboardEvent, useActionState, useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Alert, FormField } from "@/design-system/patterns";
import { Button, Checkbox, DatePicker, Input, RadioGroup, Select, Textarea } from "@/design-system/primitives";
import { Stepper } from "@/features/animals/Stepper";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { TreatmentFormState } from "./actions";
import { formatDayLong, formatDayShort, formatRange, formatSchedule, formatTime, localParts } from "./format";
import {
  addDays,
  defaultTimes,
  INTERVALS,
  intervalTimes,
  parseTreatmentForm,
  readTreatmentForm,
  ROUTES,
  stepOf,
  type TreatmentField,
  type TreatmentFormValues,
  UNITS,
} from "./schemas";
import styles from "./TreatmentWizard.module.css";

const STEP_ICONS: readonly IconName[] = ["pill", "syringe", "calendar", "history", "check"];
const LAST_STEP = 5;

/** Horas del día cada 15 minutos, para las listas de hora (el control nativo está vetado). */
const TIME_OPTIONS = Array.from({ length: 96 }, (_, n) => {
  const value = `${String(Math.floor(n / 4)).padStart(2, "0")}:${String((n % 4) * 15).padStart(2, "0")}`;
  return { value, label: formatTime(value) };
});

type WizardProps = {
  /** Server Action ligada al animal (y al tratamiento que reemplaza, si lo hay). */
  action: (state: TreatmentFormState, formData: FormData) => Promise<TreatmentFormState>;
  animalId: string;
  animalName: string;
  /** «Hoy» de la persona (AAAA-MM-DD). */
  today: string;
  /** Tratamientos activos del animal, para avisar si se repite el medicamento. */
  active: readonly { id: string; medication: string }[];
  /** Datos precargados («Cambiar horario»). */
  initialValues?: TreatmentFormValues;
  /** Nombre del tratamiento que se terminará al activar este. */
  replacesName?: string;
};

/** Registrar un tratamiento en 5 pasos (maqueta, sección 16). Nada se guarda hasta «Activar». */
export function TreatmentWizard({ action: submit, animalId, animalName, today, active, initialValues, replacesName }: WizardProps) {
  const t = getMessages().treatments;
  const [state, action] = useActionState(submit, { status: "idle", attempt: 0, values: initialValues });
  const formRef = useRef<HTMLFormElement>(null);
  const stepLabelRef = useRef<HTMLParagraphElement>(null);
  const [step, setStep] = useState(1);
  const [moved, setMoved] = useState(false);
  const [clientErrors, setClientErrors] = useState<Partial<Record<TreatmentField, string>>>({});
  const [seenAttempt, setSeenAttempt] = useState(state.attempt);

  // Tras cada respuesta: con «Revisar» correcto, al paso 5; con error, al
  // primer paso con un campo marcado (o se queda donde estaba).
  if (state.attempt !== seenAttempt) {
    setSeenAttempt(state.attempt);
    setClientErrors({});
    if (state.status === "preview") {
      setStep(LAST_STEP);
      setMoved(true);
    } else {
      setMoved(false);
      const fields = Object.keys(state.fieldErrors ?? {}) as TreatmentField[];
      if (fields.length > 0) setStep(Math.min(...fields.map((field) => stepOf[field])));
    }
  }

  useFocusResult(formRef, { status: state.status === "error" ? "error" : "idle" });

  useEffect(() => {
    if (moved) stepLabelRef.current?.focus();
  }, [step, moved]);

  // Cambio de paso: el paso anterior se desvanece y el nuevo aparece
  // (transición de vista del navegador; sin ella, cambia directo).
  const go = (next: number) => {
    const change = () =>
      flushSync(() => {
        setMoved(true);
        setStep(next);
      });
    if (typeof document !== "undefined" && "startViewTransition" in document) document.startViewTransition(change);
    else change();
  };

  const validate = (upTo: number): boolean => {
    const values = readTreatmentForm(new FormData(formRef.current ?? undefined));
    const parsed = parseTreatmentForm(values, today, upTo);
    const errors = parsed.ok ? {} : parsed.fieldErrors;
    const here = Object.fromEntries(Object.entries(errors).filter(([field]) => stepOf[field as TreatmentField] === upTo));
    setClientErrors(here);
    if (Object.keys(here).length === 0) return true;
    requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus();
    });
    return false;
  };

  const next = () => {
    if (validate(step)) go(step + 1);
  };

  // Pasos 1 a 3: Enter avanza. En el 4, el envío calcula la revisión.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (step < 4) {
      event.preventDefault();
      next();
    } else if (step === 4 && !validate(4)) event.preventDefault();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    const target = event.target as HTMLInputElement;
    if (step >= 4 || event.key !== "Enter" || target.tagName !== "INPUT") return;
    if (target.type === "checkbox" || target.type === "radio") return;
    event.preventDefault();
    next();
  };

  const errors = { ...state.fieldErrors, ...clientErrors };
  const reviewing = step === LAST_STEP && state.status === "preview";
  const title = step === LAST_STEP ? t.reviewTitle : t.title(animalName);

  return (
    <div className={styles.wizard}>
      <div className={styles.bar}>
        {step > 1 ? (
          <button type="button" className={styles.round} onClick={() => go(step - 1)} aria-label={t.back}>
            <Icon name="arrowLeft" />
          </button>
        ) : (
          <Link href={`/mis-mascotas/${animalId}`} className={styles.round} aria-label={t.backToProfile}>
            <Icon name="arrowLeft" />
          </Link>
        )}
        <h1 className={styles.barTitle}>{title}</h1>
      </div>

      <form ref={formRef} action={action} onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate className={styles.form}>
        <Stepper
          current={step}
          icons={STEP_ICONS}
          labelRef={stepLabelRef}
          text={t.step(step, t.stepNames[step - 1] ?? "")}
        />
        <FormMessage state={{ status: state.status === "error" ? "error" : "idle", message: state.message }} />
        <input type="hidden" name="intent" value={step === LAST_STEP ? "activate" : "review"} />
        <Fields
          key={state.attempt}
          values={state.values ?? {}}
          errors={errors}
          step={step}
          today={today}
          animalId={animalId}
          active={active}
        />

        {reviewing ? (
          <Review state={state} animalName={animalName} replacesName={replacesName} />
        ) : null}

        <div className={styles.actions}>
          {step < 4 ? (
            <Button block="mobile" onClick={next}>
              {t.continue}
              <Icon name="arrowRight" />
            </Button>
          ) : step === 4 ? (
            <SubmitButton block="mobile" pendingLabel={t.reviewing}>
              {t.review}
            </SubmitButton>
          ) : (
            <>
              <SubmitButton block="mobile" pendingLabel={t.activating}>
                {t.activate}
              </SubmitButton>
              <Button block="mobile" variant="ghost" onClick={() => go(1)}>
                {t.changeSomething}
              </Button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}

type FieldsProps = {
  values: TreatmentFormValues;
  errors: Partial<Record<TreatmentField, string>>;
  step: number;
  today: string;
  animalId: string;
  active: readonly { id: string; medication: string }[];
};

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase("es-MX") === b.trim().toLocaleLowerCase("es-MX");

/**
 * Todos los campos quedan montados aunque su paso esté oculto: el formulario
 * envía todo junto y lo escrito no se pierde al ir y volver.
 */
function Fields({ values, errors, step, today, animalId, active }: FieldsProps) {
  const t = getMessages().treatments;
  const uid = useId();
  const id = (name: string) => `${uid}${name}`;
  const optional = <span className={styles.optional}>{t.optional}</span>;

  const [medication, setMedication] = useState(values.medication ?? "");
  const [unit, setUnit] = useState(values.doseUnit ?? "tablet");
  const [schedule, setSchedule] = useState(values.schedule ?? "interval");
  const [interval, setInterval] = useState(values.intervalHours ?? "12");
  const [first, setFirst] = useState(values.firstTime ?? "08:00");
  const [times, setTimes] = useState<string[]>(() =>
    values.times && values.times.length > 0
      ? values.times
      : intervalTimes(values.firstTime ?? "08:00", Number(values.intervalHours ?? 12)),
  );
  const [untilMode, setUntilMode] = useState(values.untilMode ?? "days");
  const [startsOn, setStartsOn] = useState(values.startsOn ?? today);
  const [days, setDays] = useState(values.durationDays ?? "7");

  const duplicate = active.find((item) => medication.trim() && sameName(item.medication, medication));

  const changeSchedule = (value: string) => {
    setSchedule(value);
    if (value === "interval") setTimes(intervalTimes(first, Number(interval)));
    else if (times.length === 0 || value !== schedule) setTimes(defaultTimes(value === "weekdays" ? 1 : 2));
  };
  const changeInterval = (value: string) => {
    setInterval(value);
    setTimes(intervalTimes(first, Number(value)));
  };
  const changeFirst = (value: string) => {
    setFirst(value);
    setTimes(intervalTimes(value, Number(interval)));
  };
  const changeCount = (value: string) => {
    const count = Number(value);
    setTimes((current) => (current.length >= count ? current.slice(0, count) : defaultTimes(count)));
  };
  const changeTime = (index: number, value: string) => {
    setTimes((current) => current.map((time, n) => (n === index ? value : time)));
  };

  const hidden = (n: number) => step !== n;
  const dailyTimes = schedule !== "interval" || Number(interval) <= 24;
  const lastDay = (() => {
    const n = Number(days);
    if (untilMode !== "days" || !Number.isInteger(n) || n < 1 || !/^\d{4}-\d{2}-\d{2}$/.test(startsOn)) return null;
    return addDays(startsOn, n - 1);
  })();

  return (
    <>
      {/* Paso 1: qué medicamento */}
      <div className={styles.step} hidden={hidden(1)}>
        <FormField id={id("medication")} label={t.medication} hint={t.medicationHint} error={errors.medication} required>
          {(control) => (
            <Input
              {...control}
              name="medication"
              maxLength={120}
              autoComplete="off"
              value={medication}
              onChange={(event) => setMedication(event.target.value)}
            />
          )}
        </FormField>
        {duplicate ? (
          <Alert tone="warning" announce="polite" title={t.duplicate(duplicate.medication)}>
            <Link href={`/mis-mascotas/${animalId}/tratamientos/${duplicate.id}`}>{t.seeExisting}</Link>
          </Alert>
        ) : null}
        <FormField
          id={id("instructions")}
          label={
            <>
              {t.instructions} {optional}
            </>
          }
          error={errors.instructions}
        >
          {(control) => (
            <Textarea
              {...control}
              name="instructions"
              rows={3}
              maxLength={2000}
              placeholder={t.instructionsPlaceholder}
              defaultValue={values.instructions}
            />
          )}
        </FormField>
        <FormField
          id={id("prescribed_by")}
          label={
            <>
              {t.prescribedBy} {optional}
            </>
          }
          error={errors.prescribedBy}
        >
          {(control) => (
            <Input
              {...control}
              name="prescribed_by"
              maxLength={120}
              autoComplete="off"
              placeholder={t.prescribedByPlaceholder}
              defaultValue={values.prescribedBy}
            />
          )}
        </FormField>
        <p className={styles.info}>
          <Icon name="info" size="sm" />
          {t.noDoseAdvice}
        </p>
      </div>

      {/* Paso 2: cuánto y cómo */}
      <div className={styles.step} hidden={hidden(2)}>
        <FormField id={id("dose_amount")} label={t.doseAmount} error={errors.doseAmount} required>
          {(control) => (
            <Input
              {...control}
              name="dose_amount"
              inputMode="decimal"
              autoComplete="off"
              maxLength={9}
              className={styles.bigNumber}
              defaultValue={values.doseAmount ?? "1"}
            />
          )}
        </FormField>
        <RadioGroup
          id={id("dose_unit")}
          name="dose_unit"
          legend={t.doseUnit}
          appearance="chips"
          orientation="horizontal"
          options={UNITS.map((value) => ({ value, label: t.units[value] }))}
          defaultValue={unit}
          onValueChange={setUnit}
        />
        {unit === "other" ? (
          <FormField id={id("dose_unit_other")} label={t.unitOther} error={errors.doseUnitOther} required>
            {(control) => (
              <Input
                {...control}
                name="dose_unit_other"
                maxLength={30}
                autoComplete="off"
                placeholder={t.unitOtherPlaceholder}
                defaultValue={values.doseUnitOther}
              />
            )}
          </FormField>
        ) : null}
        <FormField
          id={id("route")}
          label={
            <>
              {t.route} {optional}
            </>
          }
        >
          {(control) => (
            <Select
              {...control}
              name="route"
              options={[{ value: "", label: t.routeNone }, ...ROUTES.map((value) => ({ value, label: t.routes[value] }))]}
              defaultValue={values.route ?? ""}
            />
          )}
        </FormField>
      </div>

      {/* Paso 3: cada cuándo */}
      <div className={styles.step} hidden={hidden(3)}>
        <RadioGroup
          id={id("schedule")}
          name="schedule"
          legend={t.frequency}
          options={(["interval", "times_per_day", "weekdays"] as const).map((value) => ({
            value,
            label: t.schedules[value].label,
            hint: t.schedules[value].hint,
          }))}
          defaultValue={schedule}
          onValueChange={changeSchedule}
        />

        {schedule === "interval" ? (
          <div className={styles.pair}>
            <FormField id={id("interval_hours")} label={t.every}>
              {(control) => (
                <Select
                  {...control}
                  name="interval_hours"
                  options={INTERVALS.map((value) => ({ value: String(value), label: t.intervalOptions[String(value)] ?? "" }))}
                  value={interval}
                  onValueChange={changeInterval}
                />
              )}
            </FormField>
            <FormField id={id("first_time")} label={t.firstTime} error={dailyTimes ? undefined : errors.times}>
              {(control) => (
                <Select {...control} name="first_time" options={TIME_OPTIONS} value={first} onValueChange={changeFirst} />
              )}
            </FormField>
          </div>
        ) : (
          <FormField id={id("count")} label={schedule === "weekdays" ? t.timesPerDayWeekdays : t.timesPerDay}>
            {(control) => (
              <Select
                {...control}
                options={Array.from({ length: 24 }, (_, n) => ({ value: String(n + 1), label: t.timesPerDayOption(n + 1) }))}
                value={String(times.length || 1)}
                onValueChange={changeCount}
              />
            )}
          </FormField>
        )}

        {schedule === "weekdays" ? (
          <fieldset className={styles.weekdays} aria-describedby={errors.weekdays ? id("weekdays-error") : undefined}>
            <legend className={styles.legend}>{t.weekdaysLabel}</legend>
            <div className={styles.weekdayList}>
              {t.weekdayNames.map((name, index) => (
                <Checkbox
                  key={name}
                  id={id(`weekday-${index + 1}`)}
                  name="weekdays"
                  value={String(index + 1)}
                  label={name}
                  defaultChecked={values.weekdays?.includes(String(index + 1))}
                />
              ))}
            </div>
            {errors.weekdays ? (
              <p id={id("weekdays-error")} className={styles.error} data-invalid tabIndex={-1}>
                <Icon name="danger" size="sm" />
                {errors.weekdays}
              </p>
            ) : null}
          </fieldset>
        ) : null}

        {dailyTimes ? (
          <fieldset className={styles.times}>
            <legend className={styles.legend}>{schedule === "weekdays" ? t.at : t.timesOfDay}</legend>
            <div className={styles.timeList}>
              {times.map((time, index) => (
                <Select
                  key={index}
                  id={id(`time-${index}`)}
                  name="times"
                  size="sm"
                  aria-label={t.timeN(index + 1)}
                  options={TIME_OPTIONS}
                  value={time}
                  onValueChange={(value) => changeTime(index, value)}
                  aria-invalid={errors.times ? true : undefined}
                />
              ))}
            </div>
            {errors.times ? (
              <p className={styles.error} data-invalid tabIndex={-1}>
                <Icon name="danger" size="sm" />
                {errors.times}
              </p>
            ) : (
              <p className={styles.hint}>{t.timesHint}</p>
            )}
          </fieldset>
        ) : null}
      </div>

      {/* Paso 4: cuándo empieza y termina */}
      <div className={styles.step} hidden={hidden(4)}>
        <FormField id={id("starts_on")} label={t.startsOn} error={errors.startsOn} required>
          {(control) => (
            <DatePicker
              {...control}
              name="starts_on"
              today={today}
              min={addDays(today, -30)}
              max={addDays(today, 365)}
              defaultValue={startsOn}
              onValueChange={setStartsOn}
            />
          )}
        </FormField>
        <RadioGroup
          id={id("until_mode")}
          name="until_mode"
          legend={t.untilLabel}
          appearance="chips"
          orientation="horizontal"
          options={[
            { value: "days", label: t.untilModes.days },
            { value: "date", label: t.untilModes.date },
          ]}
          defaultValue={untilMode}
          onValueChange={setUntilMode}
        />
        {untilMode === "days" ? (
          <FormField
            id={id("duration_days")}
            label={t.days}
            hint={lastDay ? t.lastDay(formatDayLong(lastDay)) : undefined}
            error={errors.end}
            required
          >
            {(control) => (
              <Input
                {...control}
                name="duration_days"
                inputMode="numeric"
                autoComplete="off"
                maxLength={3}
                value={days}
                onChange={(event) => setDays(event.target.value)}
                end={<span className={styles.suffix}>{t.daysSuffix}</span>}
              />
            )}
          </FormField>
        ) : (
          <FormField id={id("ends_on")} label={t.endsOn} error={errors.end} required>
            {(control) => (
              <DatePicker
                {...control}
                name="ends_on"
                today={today}
                min={startsOn}
                max={addDays(startsOn, 179)}
                defaultValue={values.endsOn}
              />
            )}
          </FormField>
        )}
      </div>
    </>
  );
}

/** Paso 5: resumen en lenguaje claro y las tomas por día, como las calculó la base. */
function Review({
  state,
  animalName,
  replacesName,
}: {
  state: TreatmentFormState;
  animalName: string;
  replacesName?: string;
}) {
  const t = getMessages().treatments;
  const values = state.values ?? {};
  const doses = state.doses ?? [];
  const timeZone = state.timeZone ?? "UTC";

  // Tomas agrupadas por día local.
  const byDay = new Map<string, string[]>();
  for (const instant of doses) {
    const { date, time } = localParts(instant, timeZone);
    byDay.set(date, [...(byDay.get(date) ?? []), time]);
  }
  const daysList = [...byDay.entries()];
  const firstDay = daysList[0]?.[0] ?? "";
  const lastDay = daysList.at(-1)?.[0] ?? firstDay;
  const shown = daysList.length > 4 ? [...daysList.slice(0, 3), daysList.at(-1)!] : daysList;

  const schedule = (values.schedule ?? "interval") as "interval" | "times_per_day" | "weekdays";
  const times = schedule === "interval" ? intervalTimes(values.firstTime ?? "", Number(values.intervalHours ?? 12)) : (values.times ?? []);
  const sentence = `${values.medication ?? ""}: ${formatSchedule({
    doseAmount: Number((values.doseAmount ?? "1").replace(",", ".")),
    doseUnit: values.doseUnit ?? "tablet",
    doseUnitOther: values.doseUnitOther ?? null,
    schedule,
    intervalHours: schedule === "interval" ? Number(values.intervalHours ?? 12) : null,
    times: [...new Set(times)].sort(),
    weekdays: schedule === "weekdays" ? (values.weekdays ?? []).map(Number) : null,
  })}, ${formatRange(firstDay, lastDay)}.`;
  const details = [
    t.forAnimal(animalName),
    values.prescribedBy ? t.prescribedByShort(values.prescribedBy) : null,
    values.route ? t.routes[values.route as (typeof ROUTES)[number]] : null,
  ].filter(Boolean);

  return (
    <div className={`${styles.review} enterList`}>
      <div className={styles.summary}>
        <span className={styles.count}>{t.doses(doses.length)}</span>
        <p className={styles.sentence}>{sentence}</p>
        <span className={styles.details}>{details.join(" · ")}</span>
      </div>
      <div className={styles.daysBox} aria-label={t.reviewDays} role="group">
        {shown.map(([date, list], index) => (
          <div key={date} className={styles.day}>
            <span className={styles.dayName}>
              {daysList.length > 4 && index === shown.length - 1 ? t.reviewMore(formatDayShort(date)) : formatDayShort(date)}
            </span>
            {list.map((time, n) => (
              <b key={`${time}-${n}`} className={styles.dayTime}>
                {formatTime(time)}
              </b>
            ))}
          </div>
        ))}
      </div>
      {replacesName ? (
        <Alert tone="warning" title={t.replaceNotice(replacesName)} />
      ) : null}
      <p className={styles.info}>
        <Icon name="info" size="sm" />
        {t.reviewWarning}
      </p>
    </div>
  );
}
