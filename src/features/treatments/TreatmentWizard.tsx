"use client";

import Link from "next/link";
import { type FormEvent, type KeyboardEvent, useActionState, useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Alert, FormField } from "@/design-system/patterns";
import { DatePicker, Input, RadioGroup, Select, Textarea } from "@/design-system/primitives";
import { OptionalLabel } from "@/features/animals/KindFields";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { isWide } from "@/features/animals/useFormPhoto";
import { FormMessage } from "@/features/forms/FormMessage";
import { ActionBar, fieldNote, FormButton, FormGroup, FormLink, FormShell, fullField } from "@/features/forms/FormShell";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { TreatmentFormState } from "./actions";
import { formatDayLong, formatTime } from "./format";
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
import { TreatmentSummary } from "./TreatmentSummary";
import styles from "./TreatmentWizard.module.css";

const STEP_ICONS: readonly IconName[] = ["pill", "clock", "calendar", "stickyNote", "check"];
const LAST_STEP = 5;
/** El paso que se puede omitir: las indicaciones. */
const NOTES_STEP = 4;

/** Horas del día cada 15 minutos, para las listas de hora (el control nativo está vetado). */
const TIME_OPTIONS = Array.from({ length: 96 }, (_, n) => {
  const value = `${String(Math.floor(n / 4)).padStart(2, "0")}:${String((n % 4) * 15).padStart(2, "0")}`;
  return { value, label: formatTime(value) };
});

type WizardProps = {
  /** Server Action ligada al animal (y al tratamiento que reemplaza, si lo hay). */
  action: (state: TreatmentFormState, formData: FormData) => Promise<TreatmentFormState>;
  animal: { id: string; name: string; photoUrl: string | null };
  /** «Hoy» de la persona (AAAA-MM-DD). */
  today: string;
  /** Tratamientos activos del animal, para avisar si se repite el medicamento. */
  active: readonly { id: string; medication: string }[];
  /** Datos precargados («Cambiar horario»). */
  initialValues?: TreatmentFormValues;
  /** Nombre del tratamiento que se terminará al activar este. */
  replacesName?: string;
};

/**
 * Registrar un tratamiento. En celular, en 5 pasos; en tableta y computadora,
 * una página con «Así queda» en el panel. Nada se guarda hasta «Activar».
 */
export function TreatmentWizard({ action: submit, animal, today, active, initialValues, replacesName }: WizardProps) {
  const t = getMessages().treatments;
  const cancel = getMessages().ui.cancel;
  const start: TreatmentFormValues = {
    doseAmount: "1",
    doseUnit: "tablet",
    schedule: "times_per_day",
    times: defaultTimes(2),
    startsOn: today,
    untilMode: "days",
    durationDays: "7",
    ...initialValues,
  };
  const [state, action] = useActionState(submit, { status: "idle", attempt: 0, values: start });
  const formRef = useRef<HTMLFormElement>(null);
  const labelRef = useRef<HTMLParagraphElement>(null);
  const [step, setStep] = useState(1);
  const [moved, setMoved] = useState(false);
  const [live, setLive] = useState(start);
  const [clientErrors, setClientErrors] = useState<Partial<Record<TreatmentField, string>>>({});
  const [seenAttempt, setSeenAttempt] = useState(state.attempt);

  // Tras un envío con error se abre el primer paso que lo tiene.
  if (state.attempt !== seenAttempt) {
    setSeenAttempt(state.attempt);
    setClientErrors({});
    setMoved(false);
    const fields = Object.keys(state.fieldErrors ?? {}) as TreatmentField[];
    if (fields.length > 0) setStep(Math.min(...fields.map((field) => stepOf[field])));
  }

  useFocusResult(formRef, state);
  useEffect(() => {
    if (moved) labelRef.current?.focus();
  }, [step, moved]);

  const go = (next: number) => {
    setMoved(true);
    setStep(next);
  };

  const read = () => readTreatmentForm(new FormData(formRef.current ?? undefined));
  // Un cuadro después: el calendario y las listas guardan su valor al terminar el evento.
  const refresh = () =>
    requestAnimationFrame(() => {
      if (formRef.current) setLive(read());
    });

  /** Revisa todo o, en celular, solo el paso que se ve. */
  const validate = (only?: number): boolean => {
    const parsed = parseTreatmentForm(read(), today);
    const found = Object.entries(parsed.ok ? {} : parsed.fieldErrors);
    const errors = Object.fromEntries(found.filter(([field]) => only === undefined || stepOf[field as TreatmentField] === only));
    setClientErrors(errors);
    const first = Object.keys(errors) as TreatmentField[];
    if (first.length === 0) return true;
    setStep(Math.min(...first.map((field) => stepOf[field])));
    // Espera a que se pinten los errores para llevar el foco al primero.
    requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus();
    });
    return false;
  };

  const next = () => {
    if (validate(step)) go(step + 1);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (!isWide() && step < LAST_STEP) {
      event.preventDefault();
      next();
    } else if (!validate()) event.preventDefault();
  };

  // Enter en un campo no activa el tratamiento por descuido: en celular avanza.
  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    const target = event.target as HTMLInputElement;
    if (event.defaultPrevented || event.key !== "Enter" || target.tagName !== "INPUT") return;
    if (target.type === "checkbox" || target.type === "radio") return;
    event.preventDefault();
    if (!isWide()) next();
  };

  const profile = { href: `/mis-mascotas/${animal.id}?vista=salud`, label: t.backToProfile };
  const summary = <TreatmentSummary values={live} today={today} replacesName={replacesName} />;

  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={onSubmit}
      onKeyDown={onKeyDown}
      onChange={refresh}
      onClick={refresh}
      onKeyUp={refresh}
      noValidate
    >
      <FormShell
        progressRef={labelRef}
        title={t.title(animal.name)}
        text={t.page.text}
        back={profile}
        phone={{
          title: t.stepTitles[step - 1] ?? t.title(animal.name),
          back: step === 1 ? profile : { onClick: () => go(step - 1), label: t.back },
          art: STEP_ICONS[step - 1] ?? "pill",
          progress: { step, of: LAST_STEP, label: t.step(step, t.stepTitles[step - 1] ?? "") },
        }}
        panel={
          <>
            <div className={styles.panelTop}>
              <span>{t.page.soFar}</span>
              <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.face} />
            </div>
            {summary}
          </>
        }
        panelActions={
          <>
            <FormButton look="solid" type="submit" pendingLabel={t.activating}>
              {t.activate}
            </FormButton>
            <FormLink look="outline" href={profile.href}>
              {cancel}
            </FormLink>
          </>
        }
        message={<FormMessage state={{ status: state.status, message: state.message }} />}
      >
        <Fields
          key={state.attempt}
          values={state.values ?? start}
          errors={{ ...state.fieldErrors, ...clientErrors }}
          step={step}
          today={today}
          animalId={animal.id}
          active={active}
        />
        <FormGroup icon="check" title={t.page.soFar} tone="white" off={step !== LAST_STEP} phoneOnly>
          <div className={`${fullField} ${styles.review}`}>{summary}</div>
          <p className={fieldNote}>{t.reviewWarning}</p>
        </FormGroup>
      </FormShell>
      <ActionBar
        show="phone"
        start={
          step === NOTES_STEP ? (
            <FormButton look="quiet" onClick={next}>
              {getMessages().animalForm.skipStep}
            </FormButton>
          ) : (
            <FormLink look="quiet" href={profile.href}>
              {cancel}
            </FormLink>
          )
        }
        main={
          step < LAST_STEP ? (
            <FormButton key="next" look="main" icon="arrowRight" onClick={next}>
              {getMessages().animalForm.continue}
            </FormButton>
          ) : (
            <FormButton key="save" look="main" type="submit" icon="check" pendingLabel={t.activating}>
              {t.activateShort}
            </FormButton>
          )
        }
      />
      <ActionBar
        show="tablet"
        start={
          <FormLink look="quiet" href={profile.href}>
            {cancel}
          </FormLink>
        }
        main={
          <FormButton look="main" type="submit" icon="check" pendingLabel={t.activating}>
            {t.activate}
          </FormButton>
        }
      />
    </form>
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

/** Duraciones de un toque; el resto, con «Otra» o «Hasta una fecha». */
const QUICK_DAYS = ["5", "7", "10", "14"];

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase("es-MX") === b.trim().toLocaleLowerCase("es-MX");

/**
 * Todos los campos quedan montados aunque su paso esté oculto: el formulario
 * envía todo junto y lo escrito no se pierde al ir y volver.
 */
function Fields({ values, errors, step, today, animalId, active }: FieldsProps) {
  const t = getMessages().treatments;
  const uid = useId();
  const id = (name: string) => `${uid}${name}`;
  const off = (n: number) => step !== n;

  const [medication, setMedication] = useState(values.medication ?? "");
  const [unit, setUnit] = useState(values.doseUnit ?? "tablet");
  const [weekdays, setWeekdays] = useState(values.weekdays ?? []);
  const [schedule, setSchedule] = useState(values.schedule ?? "times_per_day");
  const [interval, setInterval] = useState(values.intervalHours ?? "12");
  const [first, setFirst] = useState(values.firstTime ?? "08:00");
  const [times, setTimes] = useState<string[]>(values.times ?? []);
  const [untilMode, setUntilMode] = useState(values.untilMode ?? "days");
  const [startsOn, setStartsOn] = useState(values.startsOn ?? today);
  const [days, setDays] = useState(values.durationDays ?? "7");
  const [otherDuration, setOtherDuration] = useState(!QUICK_DAYS.includes(days));

  const duplicate = active.find((item) => medication.trim() && sameName(item.medication, medication));
  const duration = untilMode === "date" ? "date" : otherDuration ? "other" : days;
  const lastDay = untilMode === "days" && /^[1-9]\d{0,2}$/.test(days) && startsOn ? addDays(startsOn, Number(days) - 1) : null;

  const changeSchedule = (value: string) => {
    setSchedule(value);
    setTimes(value === "interval" ? intervalTimes(first, Number(interval)) : defaultTimes(value === "weekdays" ? 1 : 2));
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
  const changeDuration = (value: string) => {
    setUntilMode(value === "date" ? "date" : "days");
    setOtherDuration(value === "other");
    if (QUICK_DAYS.includes(value)) setDays(value);
  };
  const countLabel = schedule === "weekdays" ? t.timesPerDayWeekdays : t.timesPerDay;

  return (
    <>
      <FormGroup icon="pill" title={t.page.medicine} tone="tint" off={off(1)}>
        <FormField id={id("medication")} label={t.medication} error={errors.medication} required>
          {(control) => (
            <Input
              {...control}
              name="medication"
              maxLength={120}
              autoComplete="off"
              placeholder={t.medicationHint}
              value={medication}
              onChange={(event) => setMedication(event.target.value)}
            />
          )}
        </FormField>
        <FormField id={id("prescribed_by")} label={<OptionalLabel>{t.prescribedBy}</OptionalLabel>} error={errors.prescribedBy}>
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
        {duplicate ? (
          <div className={fullField}>
            <Alert tone="warning" announce="polite" title={t.duplicate(duplicate.medication)}>
              <Link href={`/mis-mascotas/${animalId}/tratamientos/${duplicate.id}`}>{t.seeExisting}</Link>
            </Alert>
          </div>
        ) : null}
        <div className={styles.dose}>
          <FormField id={id("dose_amount")} label={t.doseAmount} error={errors.doseAmount} required>
            {(control) => (
              <Input {...control} name="dose_amount" inputMode="decimal" autoComplete="off" maxLength={9} defaultValue={values.doseAmount} />
            )}
          </FormField>
          <FormField id={id("dose_unit")} label={t.doseUnit}>
            {(control) => (
              <Select
                {...control}
                name="dose_unit"
                options={UNITS.map((value) => ({ value, label: t.units[value] }))}
                value={unit}
                onValueChange={setUnit}
              />
            )}
          </FormField>
        </div>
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
        <FormField id={id("route")} label={<OptionalLabel>{t.route}</OptionalLabel>}>
          {(control) => (
            <Select
              {...control}
              name="route"
              options={[{ value: "", label: t.routeNone }, ...ROUTES.map((value) => ({ value, label: t.routes[value] }))]}
              defaultValue={values.route ?? ""}
            />
          )}
        </FormField>
        <p className={fieldNote}>{t.noDoseAdvice}</p>
      </FormGroup>

      <FormGroup icon="clock" title={t.page.schedule} tone="accent" off={off(2)}>
        <div className={fullField}>
          <RadioGroup
            id={id("schedule")}
            name="schedule"
            legend={t.frequency}
            appearance="chips"
            options={(["times_per_day", "interval", "weekdays"] as const).map((value) => ({ value, label: t.schedules[value] }))}
            defaultValue={schedule}
            onValueChange={changeSchedule}
          />
        </div>
        {schedule === "weekdays" ? (
          <fieldset className={`${fullField} ${styles.group}`} aria-describedby={errors.weekdays ? id("weekdays-error") : undefined}>
            <legend className={styles.legend}>{t.weekdaysLabel}</legend>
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
                      onChange={({ target }) =>
                        setWeekdays((current) => (target.checked ? [...current, day] : current.filter((item) => item !== day)))
                      }
                    />
                    <span aria-hidden="true">{t.weekdayShort[index]}</span>
                  </label>
                );
              })}
            </div>
            <ErrorText id={id("weekdays-error")} text={errors.weekdays} />
          </fieldset>
        ) : null}
        {schedule === "interval" ? (
          <>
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
            <FormField id={id("first_time")} label={t.firstTime} error={errors.times}>
              {(control) => <Select {...control} name="first_time" options={TIME_OPTIONS} value={first} onValueChange={changeFirst} />}
            </FormField>
            {Number(interval) <= 24 ? times.map((time) => <input key={time} type="hidden" name="times" value={time} />) : null}
          </>
        ) : (
          <>
            {times.length <= 4 ? (
              <RadioGroup
                key={schedule}
                id={id("count")}
                name="count"
                legend={countLabel}
                appearance="chips"
                options={["1", "2", "3", "4"].map((value) => ({ value, label: value }))}
                defaultValue={String(times.length || 1)}
                onValueChange={changeCount}
              />
            ) : (
              <FormField id={id("count")} label={countLabel}>
                {(control) => (
                  <Select
                    {...control}
                    options={Array.from({ length: 24 }, (_, n) => ({ value: String(n + 1), label: t.timesPerDayOption(n + 1) }))}
                    value={String(times.length)}
                    onValueChange={changeCount}
                  />
                )}
              </FormField>
            )}
            <fieldset className={styles.group}>
              <legend className={styles.legend}>{t.timesOfDay}</legend>
              <div className={styles.times}>
                {times.map((time, index) => (
                  <Select
                    key={index}
                    id={id(`time-${index}`)}
                    name="times"
                    aria-label={t.timeN(index + 1)}
                    options={TIME_OPTIONS}
                    value={time}
                    onValueChange={(value) => setTimes((current) => current.map((item, n) => (n === index ? value : item)))}
                    aria-invalid={errors.times ? true : undefined}
                  />
                ))}
              </div>
              <ErrorText id={id("times-error")} text={errors.times} />
            </fieldset>
          </>
        )}
      </FormGroup>

      <FormGroup icon="calendar" title={t.page.duration} tone="cool" off={off(3)}>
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
        <input type="hidden" name="until_mode" value={untilMode} />
        {duration === "date" ? (
          <FormField id={id("ends_on")} label={t.endsOn} error={errors.end} required>
            {(control) => (
              <DatePicker
                {...control}
                name="ends_on"
                today={today}
                min={startsOn || today}
                max={addDays(startsOn || today, 179)}
                defaultValue={values.endsOn}
              />
            )}
          </FormField>
        ) : duration === "other" ? (
          <FormField id={id("duration_days")} label={t.days} hint={lastDay ? t.lastDay(formatDayLong(lastDay)) : undefined} error={errors.end} required>
            {(control) => (
              <Input
                {...control}
                name="duration_days"
                inputMode="numeric"
                autoComplete="off"
                maxLength={3}
                value={days}
                onChange={(event) => setDays(event.target.value)}
              />
            )}
          </FormField>
        ) : (
          <input type="hidden" name="duration_days" value={days} />
        )}
        <div className={fullField}>
          <RadioGroup
            id={id("duration")}
            name="duration"
            legend={t.untilLabel}
            appearance="chips"
            options={[
              ...QUICK_DAYS.map((value) => ({ value, label: t.daysOption(Number(value)) })),
              { value: "other", label: t.page.otherDuration },
              { value: "date", label: t.page.untilDate },
            ]}
            defaultValue={duration}
            onValueChange={changeDuration}
          />
        </div>
      </FormGroup>

      <FormGroup icon="stickyNote" title={t.page.notes} tone="white" off={off(NOTES_STEP)}>
        <div className={fullField}>
          <FormField id={id("instructions")} label={<OptionalLabel>{t.instructions}</OptionalLabel>} error={errors.instructions}>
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
        </div>
      </FormGroup>
    </>
  );
}

function ErrorText({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className={styles.error} data-invalid tabIndex={-1}>
      <Icon name="danger" size="sm" />
      {text}
    </p>
  );
}
