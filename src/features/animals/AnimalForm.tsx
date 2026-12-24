"use client";

import Link from "next/link";
import { type FormEvent, type KeyboardEvent, type ReactNode, useActionState, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Blob, FormField } from "@/design-system/patterns";
import { Button, ButtonLink, Checkbox, DatePicker, Input, RadioGroup, Select, Textarea } from "@/design-system/primitives";
import { ageFrom, parseCivilDate } from "@/domain/animals/age";
import { formatMicrochip, normalizeMicrochip } from "@/domain/animals/microchip";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { SpeciesCatalog } from "@/server/animals";
import { type AnimalField, type AnimalFormState, type AnimalFormValues, ALERTS_MAX, MARKS_MAX, OTHER_SPECIES } from "./form-state";
import { formatAge } from "./format-age";
import { KindFields, kindErrors, OptionalLabel } from "./KindFields";
import { type FormPhoto, LiveCard, type LivePet } from "./LiveCard";
import { quickPickIcon } from "./species-icon";
import { Stepper } from "./Stepper";
import farewell from "@/features/farewell/Farewell.module.css";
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
   * En escritorio los dos son la misma página: tarjeta viva a la izquierda y
   * todos los datos a la derecha, sin entrada ni pasos. Lo que cambia entre un
   * diseño y otro lo decide el CSS (64rem): así no parpadea al cargar.
   */
  mode: "create" | "edit";
  /** Datos guardados, al editar. */
  initialValues?: AnimalFormValues;
  /** Encabezado de la pantalla de edición en móvil (botón atrás, título, avatar). */
  header?: ReactNode;
  /** Escritorio, al editar: título, a dónde vuelve, foto guardada y lo que va bajo la tarjeta. */
  page?: { title: string; back: string; photo?: { url: string; source: string }; aside: ReactNode };
};

/** Escritorio: todo en una página. Igual que en AnimalForm.module.css. */
const isWide = () => window.matchMedia("(width >= 64rem)").matches;

/** Paso donde vive cada campo con error, para volver a él tras enviar. */
const stepOf: Record<AnimalField, number> = { name: 1, taxon: 1, breed: 1, birth: 2, arrived: 2, marks: 4, alerts: 4, microchip: 4 };

/** Último paso del formulario: ahí se guarda. La foto (paso 5) va en otra pantalla. */
const LAST_STEP = 4;

export function AnimalForm({ catalog, today, action: submit, mode, initialValues, header, page }: AnimalFormProps) {
  const t = getMessages().animalForm;
  const [state, dispatch] = useActionState(submit, { status: "idle", attempt: 0, values: initialValues });
  const formRef = useRef<HTMLFormElement>(null);
  const stepLabelRef = useRef<HTMLParagraphElement>(null);
  const introTitleRef = useRef<HTMLHeadingElement>(null);
  const wizard = mode === "create";
  // 0 = entrada «¿Nueva mascota?»; 1–4 = pasos del formulario.
  const [step, setStep] = useState(wizard ? 0 : 1);
  const [moved, setMoved] = useState(false);
  const [live, setLive] = useState(() => describe(initialValues ?? {}, catalog, today));
  const [photo, setPhoto] = useState<FormPhoto | null>(null);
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
    const errors = kindErrors(new FormData(formRef.current ?? undefined));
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

  // La tarjeta se arma con lo que lleva el formulario, tras cada cambio. Se lee
  // un cuadro después: las listas y el calendario propios guardan su valor en
  // un campo oculto que React actualiza al terminar el evento.
  const refresh = () =>
    requestAnimationFrame(() => {
      if (formRef.current) setLive(describe(valuesOf(new FormData(formRef.current)), catalog, today));
    });

  /** En la página de escritorio la foto va en el mismo envío. */
  const action = (formData: FormData) => {
    if (isWide()) {
      formData.set("one_page", "1");
      if (photo) {
        formData.set("photo", photo.blob, "foto.jpg");
        formData.set("crop", photo.crop);
        if (photo.takenOn) formData.set("takenOn", photo.takenOn);
        if (photo.reframe) formData.set("reframe", "1");
      }
    }
    dispatch(formData);
  };

  // Enter en un campo antes del último paso avanza en vez de guardar a medias.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (isWide()) {
      if (wizard && !validateFirstStep()) event.preventDefault();
      return;
    }
    if (wizard && step < LAST_STEP) {
      event.preventDefault();
      next();
    }
  };

  // Enter en un campo de texto antes del último paso equivale a «Continuar»
  // (sin botón de envío visible, el navegador no siempre envía el formulario).
  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    const target = event.target as HTMLElement;
    if (!wizard || step >= LAST_STEP || isWide() || event.key !== "Enter" || target.tagName !== "INPUT") return;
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
      {header ? <div className={styles.phoneHeader}>{header}</div> : null}

      {wizard ? (
        <section className={styles.intro} data-off={step !== 0 || undefined} aria-labelledby="intro-title">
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
          <Link href="/mis-mascotas/anteriores/agregar" className={`${farewell.quiet} ${styles.introPast}`}>
            <Icon name="heart" />
            {t.introPast}
          </Link>
        </section>
      ) : null}

      <form
        ref={formRef}
        action={action}
        onSubmit={onSubmit}
        onKeyDown={onKeyDown}
        onChange={refresh}
        onClick={refresh}
        onKeyUp={refresh}
        noValidate
        data-off={(wizard && step === 0) || undefined}
        className={styles.form}
      >
        <div className={styles.pageBar}>
          <Link
            href={page?.back ?? "/mis-mascotas"}
            className={styles.round}
            aria-label={page ? t.backToProfile : t.back}
          >
            <Icon name="arrowLeft" />
          </Link>
          <h1 className={styles.pageTitle}>{page?.title ?? t.page.title}</h1>
          {page ? (
            <ButtonLink href={page.back} variant="secondary">
              {getMessages().ui.cancel}
            </ButtonLink>
          ) : null}
          <SubmitButton pendingLabel={t.submitting}>
            {page ? t.saveChanges : live.name ? t.page.registerName(live.name) : t.page.register}
          </SubmitButton>
        </div>
        <div className={styles.aside}>
          <LiveCard pet={live} saved={page?.photo} photo={photo} onPhoto={setPhoto} />
          {page ? (
            page.aside
          ) : (
            <Link href="/mis-mascotas/anteriores/agregar" className={farewell.quiet}>
              <Icon name="heart" />
              {t.page.past}
            </Link>
          )}
        </div>
        <div className={styles.cards}>
        {wizard ? (
          <div className={styles.phoneOnly}>
            <Stepper current={Math.max(step, 1)} labelRef={stepLabelRef} />
          </div>
        ) : null}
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
  const [precision, setPrecision] = useState(values.birthPrecision ?? "unknown");
  const [sex, setSex] = useState(values.sex ?? "");

  const birthError = errors.birth;
  const monthError = birthError === t.validation.birthMonthRequired ? birthError : undefined;
  const yearError = precision !== "day" && !monthError ? birthError : undefined;
  const off = (n: number) => (wizard && step !== n) || undefined;
  const title = (text: string, optional = true) => (
    <h2 className={styles.cardTitle}>{optional ? <OptionalLabel>{text}</OptionalLabel> : text}</h2>
  );

  return (
    <>
      <section className={`${styles.step} ${styles.who}`} data-off={off(1)}>
        {title(t.page.who, false)}
        <KindFields uid={uid} values={values} errors={errors} catalog={catalog} hint={wizard} wide />
      </section>

      <section className={`${styles.step} ${styles.half}`} data-off={off(2)}>
        {title(t.page.birth)}
        <RadioGroup
          id={id("birth_precision")}
          name="birth_precision"
          legend={<ByWidth phone={t.birth} wide={t.page.birthAsk} />}
          appearance="chips"
          defaultValue={precision}
          onValueChange={setPrecision}
          options={[
            { value: "unknown", label: t.birthOptions.unknown },
            { value: "year", label: <ByWidth phone={t.birthOptions.year} wide={t.page.birthOptions.year} /> },
            { value: "month", label: <ByWidth phone={t.birthOptions.month} wide={t.page.birthOptions.month} /> },
            { value: "day", label: <ByWidth phone={t.birthOptions.day} wide={t.page.birthOptions.day} /> },
          ]}
        />
        {precision === "day" ? (
          <div className="enter">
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
          </div>
        ) : null}
        {precision === "month" || precision === "year" ? (
          <div key={precision} className={`${styles.dateParts} enter`}>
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
        {/* Para los festejos (maqueta de cumpleaños): opcional y solo al editar, para no alargar el registro. */}
        {wizard ? null : (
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
        )}
        {wizard || values.celebrateMonths === undefined ? null : (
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
      </section>

      <section className={`${styles.step} ${styles.half}`} data-off={off(3)}>
        {title(t.page.sex)}
        <RadioGroup
          id={id("sex")}
          name="sex"
          legend={<ByWidth phone={t.sex} wide={t.page.sexIs} />}
          appearance="chips"
          defaultValue={values.sex}
          onValueChange={setSex}
          options={[
            { value: "female", label: t.sexOptions.female },
            { value: "male", label: t.sexOptions.male },
            { value: "unknown", label: t.sexOptions.unknown },
          ]}
        />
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
      </section>

      <section className={`${styles.step} ${styles.identity}`} data-off={off(4)}>
        {title(t.page.identity)}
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
      </section>
    </>
  );
}

/** Texto distinto en móvil y en la página de escritorio; solo se ve (y se lee) uno. */
function ByWidth({ phone, wide }: { phone: string; wide: string }) {
  return (
    <>
      <span className={styles.phoneOnly}>{phone}</span>
      <span className={styles.wideOnly}>{wide}</span>
    </>
  );
}

const text = (data: FormData, name: string) => String(data.get(name) ?? "");

/** Lo que muestra la tarjeta, leído del formulario. */
function valuesOf(data: FormData): AnimalFormValues {
  return {
    name: text(data, "name"),
    taxonChoice: text(data, "taxon"),
    taxonListed: text(data, "taxon_listed"),
    breed: text(data, "breed"),
    birthPrecision: text(data, "birth_precision"),
    birthDay: text(data, "birth_day"),
    birthMonth: text(data, "birth_month"),
    birthYear: text(data, "birth_year"),
  };
}

function describe(values: AnimalFormValues, catalog: SpeciesCatalog, today: string): LivePet {
  const t = getMessages().animalForm;
  const quick = catalog.quickPicks.find((taxon) => taxon.id === values.taxonChoice);
  const listed =
    values.taxonChoice === OTHER_SPECIES
      ? catalog.groups.flatMap((group) => group.taxa).find((taxon) => taxon.id === values.taxonListed)
      : undefined;
  const species = quick ? (t.quickLabels[quick.slug] ?? quick.name) : listed?.name;
  const age = ageOf(values, today);
  return {
    name: values.name?.trim() ?? "",
    species,
    icon: (quick && quickPickIcon(quick.slug)) ?? (listed ? "squirrel" : "pawPrint"),
    detail: [values.breed?.trim() || species, age].filter(Boolean).join(" · "),
  };
}

/** «unos 3 años»; vacío mientras la fecha esté incompleta o sea futura. */
function ageOf(values: AnimalFormValues, today: string): string | null {
  const precision = values.birthPrecision;
  if (precision !== "day" && precision !== "month" && precision !== "year") return null;
  const month = precision === "month" ? values.birthMonth?.padStart(2, "0") : "01";
  const iso = precision === "day" ? values.birthDay : `${values.birthYear}-${month}-01`;
  const birth = parseCivilDate(iso);
  const now = parseCivilDate(today);
  if (!birth || !now || birth.year < 1900 || !iso || iso > today) return null;
  const age = formatAge(ageFrom(birth, precision, now));
  return age.charAt(0).toLowerCase() + age.slice(1);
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
