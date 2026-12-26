"use client";

import Link from "next/link";
import { type FormEvent, type KeyboardEvent, type ReactNode, useActionState, useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { FormField } from "@/design-system/patterns";
import { Checkbox, DatePicker, Input, RadioGroup, Select, Textarea } from "@/design-system/primitives";
import { ageFrom, type DatePrecision, parseCivilDate } from "@/domain/animals/age";
import { formatMicrochip, normalizeMicrochip } from "@/domain/animals/microchip";
import { FormMessage } from "@/features/forms/FormMessage";
import { ActionBar, fieldNote, footLink, FormButton, FormGroup, FormLink, FormShell, fullField } from "@/features/forms/FormShell";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { formatRecordDate } from "@/features/health/format";
import { getMessages } from "@/i18n";
import type { SpeciesCatalog } from "@/server/animals";
import { type AnimalField, type AnimalFormState, type AnimalFormValues, ALERTS_MAX, MARKS_MAX, OTHER_SPECIES } from "./form-state";
import { formatAge } from "./format-age";
import { KindFields, kindErrors, OptionalLabel } from "./KindFields";
import { LiveCard, type LivePet, PhotoField } from "./LiveCard";
import { quickPickIcon } from "./species-icon";
import { appendPhoto, type FormPhoto, isWide, useFormPhoto } from "./useFormPhoto";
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
   * `create`: en celular va por pasos (1 nombre, especie y raza, 2 nacimiento,
   * 3 sexo y esterilización, 4 señas y microchip, 5 foto) y todo se guarda al
   * final. `edit`: todo junto, con los datos cargados. En tableta y
   * computadora los dos son la misma página.
   */
  mode: "create" | "edit";
  /** Datos guardados, al editar. */
  initialValues?: AnimalFormValues;
  /** Al editar: título, a dónde vuelve, foto guardada y lo que va al final. */
  page?: { title: string; back: string; photo?: { url: string; source: string }; foot: ReactNode };
};

/** Paso donde vive cada campo con error, para volver a él tras enviar. */
const stepOf: Record<AnimalField, number> = { name: 1, taxon: 1, breed: 1, birth: 2, arrived: 2, marks: 4, alerts: 4, microchip: 4 };

/** Señas y microchip. */
const IDENTITY_STEP = 4;
/** La foto: ahí se guarda todo. */
const LAST_STEP = 5;
/** Lugar de la ilustración de cada paso. */
const STEP_ART: readonly IconName[] = ["pawPrint", "cake", "venusAndMars", "copy", "camera"];

export function AnimalForm({ catalog, today, action: submit, mode, initialValues, page }: AnimalFormProps) {
  const t = getMessages().animalForm;
  const [state, dispatch] = useActionState(submit, { status: "idle", attempt: 0, values: initialValues });
  const formRef = useRef<HTMLFormElement>(null);
  const stepLabelRef = useRef<HTMLParagraphElement>(null);
  const wizard = mode === "create";
  const [step, setStep] = useState(1);
  const [moved, setMoved] = useState(false);
  const [live, setLive] = useState(() => describe(initialValues ?? {}, catalog, today));
  const [photo, setPhoto] = useState<FormPhoto | null>(null);
  const picker = useFormPhoto({ source: page?.photo?.source, name: live.name, photo, onPhoto: setPhoto });
  /** Se omitieron las señas y el microchip: lo escrito ahí no cuenta. */
  const [noIdentity, setNoIdentity] = useState(false);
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
      setStep(fields.length > 0 ? Math.min(...fields.map((field) => stepOf[field])) : state.repeatedMicrochip ? IDENTITY_STEP : LAST_STEP);
    }
  }

  useFocusResult(formRef, state);

  // Al cambiar de paso a mano, el foco va al avance («Paso N de 5»).
  useEffect(() => {
    if (moved) stepLabelRef.current?.focus();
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
    if (step === IDENTITY_STEP) setNoIdentity(false);
    go(step + 1);
  };
  const skip = () => {
    if (step === 2) formRef.current?.querySelector<HTMLInputElement>('input[name="birth_precision"][value="unknown"]')?.click();
    if (step === IDENTITY_STEP) setNoIdentity(true);
    go(step + 1);
  };

  // La tarjeta se arma con lo que lleva el formulario, tras cada cambio. Se lee
  // un cuadro después: las listas y el calendario propios guardan su valor en
  // un campo oculto que React actualiza al terminar el evento.
  const refresh = () =>
    requestAnimationFrame(() => {
      if (formRef.current) setLive(describe(valuesOf(new FormData(formRef.current)), catalog, today));
    });

  const action = (formData: FormData) => {
    appendPhoto(formData, photo);
    if (wizard && !isWide()) formData.set("by_steps", "1");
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

  const errors = { ...state.fieldErrors, ...clientErrors };

  const back = page?.back ?? "/mis-mascotas";
  const title = page?.title ?? t.page.title;
  const cancel = getMessages().ui.cancel;
  const save = page ? t.saveChanges : t.page.save;
  const photoUrl = photo?.url ?? page?.photo?.url;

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
        progressRef={stepLabelRef}
        title={title}
        text={page ? t.page.editText : t.page.text}
        back={{ href: back, label: page ? t.backToProfile : t.back }}
        phone={{
          title: wizard ? (t.stepTitles[step - 1] ?? title) : title,
          back: wizard && step > 1 ? { onClick: () => go(step - 1), label: t.previous } : { href: back, label: page ? t.backToProfile : t.back },
          art: STEP_ART[wizard ? step - 1 : 0] ?? "pawPrint",
          progress: wizard ? { step, of: LAST_STEP, label: t.step(step, t.stepNames[step - 1] ?? "") } : undefined,
        }}
        panelSplit
        panel={<LiveCard pet={live} url={photoUrl} later={Boolean(page?.photo && photo)} picker={picker} />}
        panelActions={
          <>
            <FormButton look="solid" type="submit" pendingLabel={t.submitting}>
              {save}
            </FormButton>
            <FormLink look="outline" href={back}>
              {cancel}
            </FormLink>
          </>
        }
        message={<FormMessage state={state} />}
        foot={
          page ? (
            page.foot
          ) : (
            <Link href="/mis-mascotas/anteriores/agregar" className={footLink} data-off={step > 1 || undefined}>
              {t.page.past}
            </Link>
          )
        }
      >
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
        {noIdentity ? <input type="hidden" name="skip_identity" value="1" /> : null}
        <FormGroup icon="camera" title={t.page.photo} tone="tint" off={wizard && step !== LAST_STEP} phoneOnly>
          <PhotoField url={photoUrl} later={Boolean(page?.photo && photo)} canReframe={Boolean(page?.photo && !photo)} picker={picker} />
        </FormGroup>
      </FormShell>
      {picker.element}

      {wizard ? (
          <ActionBar
            show="phone"
            // Con `key`: si React reusara el botón, tocar «Omitir» enviaría el formulario.
            start={
              step === 1 ? (
                <FormLink look="quiet" href={back}>
                  {cancel}
                </FormLink>
              ) : step < LAST_STEP ? (
                <FormButton key="skip" look="quiet" onClick={skip}>
                  {t.skipStep}
                </FormButton>
              ) : photo ? null : (
                <FormButton key="later" look="quiet" type="submit">
                  {t.photoNotNow}
                </FormButton>
              )
            }
            main={
              step < LAST_STEP ? (
                <FormButton key="next" look="main" icon="arrowRight" onClick={next}>
                  {t.continue}
                </FormButton>
              ) : (
                <FormButton key="save" look="main" type="submit" icon="check" pendingLabel={t.submitting}>
                  {t.finish}
                </FormButton>
              )
            }
          />
      ) : null}
      <ActionBar
        show={wizard ? "tablet" : "both"}
        start={
          <FormLink look="quiet" href={back}>
            {cancel}
          </FormLink>
        }
        main={
          <FormButton look="main" type="submit" icon="check" pendingLabel={t.submitting}>
            {save}
          </FormButton>
        }
      />
    </form>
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
 * formulario envía todo junto al final y lo escrito no se pierde al ir y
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
  const off = (n: number) => wizard && step !== n;

  return (
    <>
      <FormGroup icon="pawPrint" title={t.page.who} tone="tint" off={off(1)}>
        <KindFields uid={uid} values={values} errors={errors} catalog={catalog} />
      </FormGroup>

      <FormGroup icon="cake" title={t.page.birth} tone="accent" off={off(2)}>
        <div className={fullField}>
          <RadioGroup
            id={id("birth_precision")}
            name="birth_precision"
            legend={t.birth}
            appearance="chips"
            defaultValue={precision}
            onValueChange={setPrecision}
            options={(["unknown", "year", "month", "day"] as const).map((value) => ({ value, label: t.birthOptions[value] }))}
          />
        </div>
        {precision === "unknown" ? <p className={`${fieldNote} enter`}>{t.birthUnknown}</p> : null}
        {precision === "day" ? (
          <div className="enter">
            <FormField id={id("birth_day")} label={t.birthDate} error={birthError} required>
              {(control) => (
                <DatePicker {...control} name="birth_day" min="1900-01-01" max={today} today={today} defaultValue={values.birthDay} />
              )}
            </FormField>
          </div>
        ) : null}
        {precision === "month" ? (
          <div className="enter">
            <FormField id={id("birth_month")} label={t.birthMonth} error={monthError} required>
              {(control) => (
                <Select
                  {...control}
                  name="birth_month"
                  defaultValue={values.birthMonth ?? ""}
                  placeholder={t.monthPlaceholder}
                  options={t.months.map((month, index) => ({
                    value: String(index + 1),
                    label: month.charAt(0).toUpperCase() + month.slice(1),
                  }))}
                />
              )}
            </FormField>
          </div>
        ) : null}
        {precision === "month" || precision === "year" ? (
          <div key={precision} className="enter">
            <FormField id={id("birth_year")} label={t.birthYear} hint={t.birthYearHint} error={yearError} required>
              {(control) => (
                <Input
                  {...control}
                  name="birth_year"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  pattern="[0-9]{4}"
                  placeholder={today.slice(0, 4)}
                  defaultValue={values.birthYear}
                />
              )}
            </FormField>
          </div>
        ) : null}
      </FormGroup>

      <FormGroup icon="venusAndMars" title={t.page.sex} tone="cool" off={off(3)}>
        <RadioGroup
          id={id("sex")}
          name="sex"
          legend={t.sex}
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
      </FormGroup>

      <FormGroup icon="copy" title={t.page.identity} tone="white" off={off(4)}>
        <CountedField
          id={id("marks")}
          name="marks"
          label={t.marks}
          placeholder={t.marksExample}
          max={MARKS_MAX}
          defaultValue={values.marks}
          error={errors.marks}
        />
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
              placeholder={t.microchipExample}
              defaultValue={values.microchip}
              onBlur={(event) => {
                event.target.value = formatMicrochip(normalizeMicrochip(event.target.value));
              }}
            />
          )}
        </FormField>
        {repeatedMicrochip ? (
          <div className={`${styles.repeated} ${fullField} enter`} role="status" data-form-message tabIndex={-1}>
            <Icon name="info" />
            <p>{t.microchipRepeated(repeatedMicrochip)}</p>
            <input type="hidden" name="microchip_seen" value={values.microchipSeen} />
          </div>
        ) : null}
      </FormGroup>

      {/* Solo al editar, para no alargar el registro. */}
      {wizard ? null : (
        <FormGroup icon="firstAid" title={t.page.more} tone="accent">
          <CountedField
            id={id("alerts")}
            name="alerts"
            label={t.alerts}
            placeholder={t.alertsExample}
            hint={t.alertsHint}
            max={ALERTS_MAX}
            defaultValue={values.alerts}
            error={errors.alerts}
          />
          <div className={styles.arrival}>
            <FormField id={id("arrived_on")} label={<OptionalLabel>{t.arrived}</OptionalLabel>} hint={t.arrivedHint} error={errors.arrived}>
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
          </div>
        </FormGroup>
      )}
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
    sex: text(data, "sex"),
    sterilized: text(data, "sterilized"),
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
  const unknown = values.birthPrecision === "unknown" ? t.page.notKnown : null;
  return {
    name: values.name?.trim() ?? "",
    kind: values.breed?.trim() || species || "",
    icon: (quick && quickPickIcon(quick.slug)) ?? (listed ? "squirrel" : "pawPrint"),
    age: age ?? unknown,
    birth: birthOf(values, today) ?? unknown,
    sex: t.sexOptions[values.sex as keyof typeof t.sexOptions] ?? null,
    sterilized: t.sterilizedOptions[values.sterilized as keyof typeof t.sterilizedOptions] ?? null,
    female: values.sex === "female",
  };
}

const PRECISIONS: readonly DatePrecision[] = ["day", "month", "year"];

/** Su nacimiento con la precisión elegida; null mientras esté incompleto o sea futuro. */
function birthDate(values: AnimalFormValues, today: string) {
  const precision = PRECISIONS.find((item) => item === values.birthPrecision);
  if (!precision) return null;
  const month = precision === "month" ? values.birthMonth?.padStart(2, "0") : "01";
  const iso = precision === "day" ? values.birthDay : `${values.birthYear}-${month}-01`;
  const date = parseCivilDate(iso);
  return date && date.year >= 1900 && iso && iso <= today ? { iso, date, precision } : null;
}

function birthOf(values: AnimalFormValues, today: string): string | null {
  const birth = birthDate(values, today);
  return birth && formatRecordDate(birth.iso, birth.precision, "short");
}

/** «Unos 3 años». */
function ageOf(values: AnimalFormValues, today: string): string | null {
  const birth = birthDate(values, today);
  const now = parseCivilDate(today);
  return birth && now ? formatAge(ageFrom(birth.date, birth.precision, now)) : null;
}

/** Texto de varios renglones con lo que lleva escrito: señas o alergias. */
function CountedField({
  id,
  name,
  label,
  placeholder,
  hint,
  max,
  defaultValue = "",
  error,
}: {
  id: string;
  name: string;
  label: string;
  placeholder: string;
  hint?: string;
  max: number;
  defaultValue?: string;
  error?: string;
}) {
  const [length, setLength] = useState(defaultValue.replace(/\r\n?/g, "\n").length);
  return (
    <FormField id={id} label={<OptionalLabel>{label}</OptionalLabel>} hint={hint} error={error}>
      {(control) => (
        <Textarea
          {...control}
          name={name}
          placeholder={placeholder}
          maxLength={max}
          count={length}
          defaultValue={defaultValue}
          onChange={(event) => setLength(event.target.value.length)}
        />
      )}
    </FormField>
  );
}
