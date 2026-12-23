"use client";

import Link from "next/link";
import { type FormEvent, type KeyboardEvent, type ReactNode, useActionState, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Blob, FormField } from "@/design-system/patterns";
import { Button, Checkbox, Combobox, DatePicker, Input, RadioGroup, Select, Textarea } from "@/design-system/primitives";
import { breedKind } from "@/domain/animals/breed";
import { formatMicrochip, normalizeMicrochip } from "@/domain/animals/microchip";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { SpeciesCatalog } from "@/server/animals";
import { type AnimalField, type AnimalFormState, type AnimalFormValues, BREED_MAX, ALERTS_MAX, MARKS_MAX, OTHER_SPECIES } from "./form-state";
import { quickPickIcon } from "./species-icon";
import { Stepper } from "./Stepper";
import styles from "./AnimalForm.module.css";

type FieldsProps = {
  catalog: SpeciesCatalog;
  /** «Hoy» de la persona (AAAA-MM-DD), tope del selector de fecha. */
  today: string;
};

type AnimalFormProps = FieldsProps & {
  /** Server Action: createAnimal para el alta o updateAnimal ligada al animal. */
  action: (state: AnimalFormState, formData: FormData) => Promise<AnimalFormState>;
  /**
   * `create`: «Registrar mascota» por pasos (entrada, 1 nombre, especie y raza,
   * 2 nacimiento, 3 sexo y esterilización, 4 señas y microchip; se guarda al
   * terminar el 4).
   * `edit`: una sola pantalla con los datos cargados.
   */
  mode: "create" | "edit";
  /** Datos guardados, al editar. */
  initialValues?: AnimalFormValues;
  /** Encabezado de la pantalla de edición (botón atrás, título, avatar). */
  header?: ReactNode;
};

/** Paso donde vive cada campo con error, para volver a él tras enviar. */
const stepOf: Record<AnimalField, number> = { name: 1, taxon: 1, breed: 1, birth: 2, arrived: 2, marks: 4, alerts: 4, microchip: 4 };

/** Último paso del formulario: ahí se guarda. La foto (paso 5) va en otra pantalla. */
const LAST_STEP = 4;

export function AnimalForm({ catalog, today, action: submit, mode, initialValues, header }: AnimalFormProps) {
  const t = getMessages().animalForm;
  const [state, action] = useActionState(submit, { status: "idle", attempt: 0, values: initialValues });
  const formRef = useRef<HTMLFormElement>(null);
  const stepLabelRef = useRef<HTMLParagraphElement>(null);
  const introTitleRef = useRef<HTMLHeadingElement>(null);
  const wizard = mode === "create";
  // 0 = entrada «¿Nueva mascota?»; 1–4 = pasos del formulario.
  const [step, setStep] = useState(wizard ? 0 : 1);
  const [moved, setMoved] = useState(false);
  const [clientErrors, setClientErrors] = useState<Partial<Record<AnimalField, string>>>({});
  const [seenAttempt, setSeenAttempt] = useState(state.attempt);

  // Tras un envío con error, se vuelve al primer paso con un campo marcado
  // ANTES de pintar, para que useFocusResult encuentre el campo visible.
  if (state.attempt !== seenAttempt) {
    setSeenAttempt(state.attempt);
    setClientErrors({});
    // El foco lo pone useFocusResult en el campo con error, no el texto del paso.
    setMoved(false);
    if (wizard) {
      const fields = Object.keys(state.fieldErrors ?? {}) as AnimalField[];
      setStep(fields.length > 0 ? Math.min(...fields.map((field) => stepOf[field])) : LAST_STEP);
    }
  }

  useFocusResult(formRef, state);

  // Al cambiar de paso a mano, el foco va al texto «Paso N de 5» (o al título de la entrada).
  useEffect(() => {
    if (!moved) return;
    (step === 0 ? introTitleRef.current : stepLabelRef.current)?.focus();
  }, [step, moved]);

  const go = (next: number) => {
    setMoved(true);
    setStep(next);
  };

  const validateFirstStep = (): boolean => {
    const data = new FormData(formRef.current ?? undefined);
    const name = String(data.get("name") ?? "").trim();
    const taxon = String(data.get("taxon") ?? "");
    const listed = String(data.get("taxon_listed") ?? "");
    const errors: Partial<Record<AnimalField, string>> = {};
    if (!name) errors.name = t.validation.nameRequired;
    if (!taxon || (taxon === OTHER_SPECIES && !listed)) errors.taxon = t.validation.speciesRequired;
    setClientErrors(errors);
    if (Object.keys(errors).length === 0) return true;
    // Espera a que se pinten los errores para llevar el foco al primero.
    requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus();
    });
    return false;
  };

  const next = () => {
    if (step === 1 && !validateFirstStep()) return;
    go(step + 1);
  };

  // Enter en un campo antes del último paso avanza en vez de guardar a medias.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (wizard && step < LAST_STEP) {
      event.preventDefault();
      next();
    }
  };

  // Enter en un campo de texto antes del último paso equivale a «Continuar»
  // (sin botón de envío visible, el navegador no siempre envía el formulario).
  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    const target = event.target as HTMLElement;
    if (!wizard || step >= LAST_STEP || event.key !== "Enter" || target.tagName !== "INPUT") return;
    // Enter ya eligió una sugerencia de la lista: no avanza.
    if (event.defaultPrevented) return;
    if ((target as HTMLInputElement).type === "checkbox" || (target as HTMLInputElement).type === "radio") return;
    event.preventDefault();
    next();
  };

  const skipBirth = () => {
    formRef.current?.querySelector<HTMLInputElement>('input[name="birth_precision"][value="unknown"]')?.click();
    go(3);
  };

  const errors = { ...state.fieldErrors, ...clientErrors };

  return (
    <div className={wizard ? styles.wizard : styles.edit} data-intro={(wizard && step === 0) || undefined}>
      {wizard && step > 0 ? (
        <div className={styles.bar}>
          <button type="button" className={styles.round} onClick={() => go(step - 1)} aria-label={t.previous}>
            <Icon name="arrowLeft" />
          </button>
          <h1 className={styles.barTitle}>{t.title}</h1>
        </div>
      ) : null}
      {header}

      {wizard ? (
        <section className={styles.intro} hidden={step !== 0} aria-labelledby="intro-title">
          <Link href="/mis-mascotas" className={styles.round} aria-label={t.back}>
            <Icon name="arrowLeft" />
          </Link>
          <div className={styles.introArt} aria-hidden="true">
            <Blob tone="amber" shape={1} className={styles.introBlob} />
            <span className={styles.introCircle}>
              <Icon name="pawPrint" />
            </span>
          </div>
          <h1 id="intro-title" ref={introTitleRef} tabIndex={-1} className={styles.introTitle}>
            {t.introTitle}
          </h1>
          <p className={styles.secondary}>{t.introText}</p>
          <Button block="mobile" className={styles.introStart} onClick={() => go(1)}>
            {t.start}
            <Icon name="arrowRight" />
          </Button>
        </section>
      ) : null}

      <form ref={formRef} action={action} onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate hidden={wizard && step === 0} className={styles.form}>
        {wizard ? <Stepper current={Math.max(step, 1)} labelRef={stepLabelRef} /> : null}
        <FormMessage state={state} />
        {/* Se vuelve a montar tras cada envío con error para mostrar lo que se escribió. */}
        <Fields
          key={state.attempt}
          values={state.values ?? {}}
          errors={errors}
          repeatedMicrochip={state.repeatedMicrochip}
          catalog={catalog}
          today={today}
          wizard={wizard}
          step={step}
        />
        <div className={styles.actions}>
          {!wizard ? (
            <SubmitButton block="mobile" pendingLabel={t.submitting}>
              {t.saveChanges}
            </SubmitButton>
          ) : step < LAST_STEP ? (
            <>
              <Button block="mobile" onClick={next}>
                {t.continue}
              </Button>
              {step === 2 ? (
                <Button block="mobile" variant="ghost" onClick={skipBirth}>
                  {t.skipStep}
                </Button>
              ) : null}
            </>
          ) : (
            <>
              <SubmitButton block="mobile" pendingLabel={t.submitting}>
                {t.saveAndContinue}
              </SubmitButton>
              <SubmitButton block="mobile" variant="ghost" name="skip_identity" pendingLabel={t.submitting}>
                {t.skipStep}
              </SubmitButton>
            </>
          )}
        </div>
      </form>
    </div>
  );
}

type FieldsState = {
  values: AnimalFormValues;
  errors: Partial<Record<AnimalField, string>>;
  repeatedMicrochip?: string;
  wizard: boolean;
  step: number;
};

/**
 * Todos los campos quedan montados aunque su paso esté oculto: así el
 * formulario envía todo junto en el paso 4 y lo escrito no se pierde al ir y
 * volver entre pasos.
 */
function Fields({ values, errors, repeatedMicrochip, catalog, today, wizard, step }: FieldsState & FieldsProps) {
  const t = getMessages().animalForm;
  // Ids únicos por formulario: Next conserva ocultas las páginas visitadas y
  // dos formularios con los mismos ids romperían la asociación de etiquetas.
  const uid = useId();
  const id = (name: string) => `${uid}${name}`;
  const [species, setSpecies] = useState(values.taxonChoice ?? "");
  const [precision, setPrecision] = useState(values.birthPrecision ?? "unknown");
  const [sex, setSex] = useState(values.sex ?? "");

  const listed = species === OTHER_SPECIES;
  const otherAnimal = catalog.quickPicks.find((taxon) => taxon.slug === "animal");
  const speciesOptions = [
    ...catalog.quickPicks
      .filter((taxon) => taxon !== otherAnimal)
      .map((taxon) => ({
        value: taxon.id,
        label: t.quickLabels[taxon.slug] ?? taxon.name,
        icon: quickPickIcon(taxon.slug),
      })),
    ...(otherAnimal
      ? [{ value: otherAnimal.id, label: t.quickLabels.animal ?? otherAnimal.name, hint: t.otherAnimalHint }]
      : []),
    { value: OTHER_SPECIES, label: t.otherSpecies, hint: t.otherSpeciesHint },
  ];

  // Al cambiar de especie la raza se vacía; si se vuelve a la guardada, reaparece.
  const speciesSlug = catalog.quickPicks.find((taxon) => taxon.id === species)?.slug ?? "";
  const breed = species ? breedKind(speciesSlug) : "none";
  const breedSuggestions = t.breedSuggestions[speciesSlug] ?? [];

  const birthError = errors.birth;
  const monthError = birthError === t.validation.birthMonthRequired ? birthError : undefined;
  const yearError = precision !== "day" && !monthError ? birthError : undefined;
  const precisionOptions = [
    { value: "unknown", label: t.birthOptions.unknown },
    { value: "year", label: t.birthOptions.year },
    { value: "month", label: t.birthOptions.month },
    { value: "day", label: t.birthOptions.day },
  ];
  const hiddenUnless = (n: number) => wizard && step !== n;
  const sterilizedField = (
    <RadioGroup
      id={id("sterilized")}
      name="sterilized"
      legend={sex === "female" ? t.sterilizedFemale : t.sterilized}
      appearance="chips"
      defaultValue={values.sterilized}
      options={[
        { value: "yes", label: t.sterilizedOptions.yes },
        { value: "no", label: t.sterilizedOptions.no },
        { value: "unknown", label: t.sterilizedOptions.unknown },
      ]}
    />
  );

  return (
    <>
      <div className={styles.step} hidden={hiddenUnless(1)}>
        <FormField
          id={id("name")}
          label={t.name}
          hint={wizard ? t.nameHint : undefined}
          error={errors.name}
          required
        >
          {(control) => (
            <Input {...control} name="name" autoComplete="off" maxLength={60} defaultValue={values.name} />
          )}
        </FormField>

        <RadioGroup
          id={id("taxon")}
          name="taxon"
          legend={t.species}
          appearance="chips"
          options={speciesOptions}
          defaultValue={values.taxonChoice}
          error={listed ? undefined : errors.taxon}
          onValueChange={setSpecies}
          required
        />
        {listed ? (
          <FormField id={id("taxon_listed")} label={t.speciesList} error={errors.taxon} required>
            {(control) => (
              <Select
                {...control}
                name="taxon_listed"
                defaultValue={values.taxonListed ?? ""}
                placeholder={t.speciesListPlaceholder}
                options={catalog.groups.map((group) => ({
                  label: group.name,
                  options: group.taxa.map((taxon) => ({ value: taxon.id, label: taxon.name })),
                }))}
              />
            )}
          </FormField>
        ) : null}
        <Checkbox id={id("taxon_uncertain")} name="taxon_uncertain" label={t.uncertain} defaultChecked={values.uncertain} />
        {breed === "none" ? null : (
          <div key={species} className="enter">
            <FormField
              id={id("breed")}
              label={<OptionalLabel>{t.breedLabels[breed]}</OptionalLabel>}
              hint={breedSuggestions.length > 0 ? t.breedHint : t.varietyHint}
              error={errors.breed}
            >
              {(control) => (
                <Combobox
                  {...control}
                  name="breed"
                  maxLength={BREED_MAX}
                  suggestions={breedSuggestions}
                  defaultValue={species === values.taxonChoice ? values.breed : undefined}
                />
              )}
            </FormField>
          </div>
        )}
      </div>

      {/* Al editar, el orden sigue la maqueta de escritorio: sexo y esterilización antes del nacimiento. */}
      {wizard ? null : (
        <>
          <SexField id={id("sex")} defaultValue={values.sex} onChange={setSex} />
          {sterilizedField}
        </>
      )}

      <div className={wizard ? styles.step : `${styles.step} ${styles.birthRow}`} hidden={hiddenUnless(2)}>
        {wizard ? (
          <RadioGroup
            id={id("birth_precision")}
            name="birth_precision"
            legend={t.birth}
            appearance="chips"
            defaultValue={precision}
            onValueChange={setPrecision}
            options={precisionOptions}
          />
        ) : (
          <FormField id={id("birth_precision")} label={t.birth}>
            {(control) => (
              <Select
                {...control}
                name="birth_precision"
                defaultValue={precision}
                onValueChange={setPrecision}
                options={precisionOptions}
              />
            )}
          </FormField>
        )}
        {precision === "day" ? (
          <FormField id={id("birth_day")} label={t.birthDate} error={birthError} required>
            {(control) => (
              <DatePicker
                {...control}
                name="birth_day"
                min="1900-01-01"
                max={today}
                today={today}
                defaultValue={values.birthDay}
              />
            )}
          </FormField>
        ) : null}
        {precision === "month" || precision === "year" ? (
          <div className={styles.dateParts}>
            {precision === "month" ? (
              <FormField id={id("birth_month")} label={t.birthMonth} error={monthError} required>
                {(control) => (
                  <Select
                    {...control}
                    name="birth_month"
                    defaultValue={values.birthMonth ?? ""}
                    placeholder={t.speciesListPlaceholder}
                    options={t.months.map((month, index) => ({
                      value: String(index + 1),
                      label: month.charAt(0).toUpperCase() + month.slice(1),
                    }))}
                  />
                )}
              </FormField>
            ) : null}
            <FormField id={id("birth_year")} label={t.birthYear} hint={t.birthYearHint} error={yearError} required>
              {(control) => (
                <Input
                  {...control}
                  name="birth_year"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  pattern="[0-9]{4}"
                  defaultValue={values.birthYear}
                />
              )}
            </FormField>
          </div>
        ) : null}
      </div>

      {/* Para los festejos (maqueta de cumpleaños): opcional y solo al editar, para no alargar el registro. */}
      {wizard ? null : (
        <>
          <div className={`${styles.step} ${styles.birthRow}`}>
            <FormField id={id("arrived_on")} label={t.arrived} hint={t.arrivedHint} error={errors.arrived}>
              {(control) => (
                <DatePicker
                  {...control}
                  name="arrived_on"
                  min="1900-01-01"
                  max={today}
                  today={today}
                  defaultValue={values.arrivedOn}
                  clearable
                />
              )}
            </FormField>
          </div>
          {values.celebrateMonths === undefined ? null : (
            <>
              <input type="hidden" name="celebrate_months_asked" value="1" />
              <Checkbox
                id={id("celebrate_months")}
                name="celebrate_months"
                label={t.celebrateMonths}
                hint={t.celebrateMonthsHint}
                defaultChecked={values.celebrateMonths}
              />
            </>
          )}
        </>
      )}

      {wizard ? (
        <div className={styles.step} hidden={hiddenUnless(3)}>
          <SexField id={id("sex")} defaultValue={values.sex} onChange={setSex} />
          {sterilizedField}
        </div>
      ) : null}

      <div className={styles.step} hidden={hiddenUnless(4)}>
        <CountedField
          id={id("marks")}
          name="marks"
          label={t.marks}
          hint={t.marksHint}
          max={MARKS_MAX}
          defaultValue={values.marks}
          error={errors.marks}
        />
        {wizard ? null : (
          <CountedField
            id={id("alerts")}
            name="alerts"
            label={t.alerts}
            hint={t.alertsHint}
            max={ALERTS_MAX}
            defaultValue={values.alerts}
            error={errors.alerts}
          />
        )}
        <FormField
          id={id("microchip")}
          label={<OptionalLabel>{t.microchip}</OptionalLabel>}
          hint={t.microchipHint}
          error={errors.microchip}
        >
          {(control) => (
            <Input
              {...control}
              name="microchip"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={24}
              defaultValue={values.microchip}
              onBlur={(event) => {
                event.target.value = formatMicrochip(normalizeMicrochip(event.target.value));
              }}
            />
          )}
        </FormField>
        {repeatedMicrochip ? (
          <div className={`${styles.repeated} enter`} role="status" data-form-message tabIndex={-1}>
            <Icon name="info" />
            <p>{t.microchipRepeated(repeatedMicrochip)}</p>
            <input type="hidden" name="microchip_seen" value={values.microchipSeen} />
          </div>
        ) : null}
      </div>
    </>
  );
}

/** «Raza (opcional)»: la marca va dentro de la etiqueta, en peso normal. */
function OptionalLabel({ children }: { children: string }) {
  return (
    <>
      {children} <span className={styles.optional}>({getMessages().ui.optional})</span>
    </>
  );
}

/** Texto de varios renglones con lo que lleva escrito: señas o alergias. */
function CountedField({
  id,
  name,
  label,
  hint,
  max,
  defaultValue = "",
  error,
}: {
  id: string;
  name: string;
  label: string;
  hint: string;
  max: number;
  defaultValue?: string;
  error?: string;
}) {
  const [length, setLength] = useState(defaultValue.replace(/\r\n?/g, "\n").length);
  return (
    <FormField
      id={id}
      label={<OptionalLabel>{label}</OptionalLabel>}
      hint={
        <span className={styles.counted}>
          <span>{hint}</span>
          <span>
            {length}/{max}
          </span>
        </span>
      }
      error={error}
    >
      {(control) => (
        <Textarea
          {...control}
          name={name}
          maxLength={max}
          defaultValue={defaultValue}
          onChange={(event) => setLength(event.target.value.length)}
        />
      )}
    </FormField>
  );
}

function SexField({ id, defaultValue, onChange }: { id: string; defaultValue?: string; onChange: (value: string) => void }) {
  const t = getMessages().animalForm;
  return (
    <RadioGroup
      id={id}
      name="sex"
      legend={t.sex}
      appearance="chips"
      defaultValue={defaultValue}
      onValueChange={onChange}
      options={[
        { value: "female", label: t.sexOptions.female },
        { value: "male", label: t.sexOptions.male },
        { value: "unknown", label: t.sexOptions.unknown },
      ]}
    />
  );
}
