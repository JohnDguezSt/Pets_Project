"use client";

import Link from "next/link";
import { type FormEvent, useActionState, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { lifeYears } from "@/domain/animals/remembrance";
import page from "@/features/animals/AnimalForm.module.css";
import type { AnimalField } from "@/features/animals/form-state";
import { ByWidth, KindFields, kindErrors, OptionalLabel } from "@/features/animals/KindFields";
import { Stepper } from "@/features/animals/Stepper";
import { appendPage, type FormPhoto, isWide } from "@/features/animals/useFormPhoto";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { SpeciesCatalog } from "@/server/animals";
import { rememberAnimal } from "./actions";
import farewell from "./Farewell.module.css";
import { DateFields, WordsField } from "./Fields";
import { cleanWords, parseDate, readDateForm } from "./form-values";
import { type LiveMemory, MemoryCard } from "./MemoryCard";
import { REMEMBER_ICONS, type RememberFormState } from "./remember-state";
import styles from "./RememberForm.module.css";

const LAST_STEP = 3;

/** En qué paso está el primer error. */
const stepOf = ({ errors }: RememberFormState) =>
  errors.kind ? 1 : errors.birth || errors.death?.date || errors.death?.month || errors.death?.year ? 2 : LAST_STEP;

/** Lo que muestra el marco, leído del formulario. */
function describe(data: FormData, today: string): LiveMemory {
  const death = readDateForm(data);
  return {
    name: String(data.get("name") ?? "").trim(),
    years: lifeYears(parseDate(readDateForm(data, "birth_"), today).iso, parseDate(death, today).iso),
    words: cleanWords(death.words),
  };
}

/**
 * Registrar a quien ya falleció: nombre y especie, sus fechas y unas palabras.
 * Por pasos en el teléfono; en escritorio, una página con su marco, que se
 * llena mientras se escribe. Como en AnimalForm, el CSS decide cuál se ve.
 */
export function RememberForm({ catalog, today }: { catalog: SpeciesCatalog; today: string }) {
  const t = getMessages().farewell.remember;
  const form = getMessages().animalForm;
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const labelRef = useRef<HTMLParagraphElement>(null);
  const [state, dispatch] = useActionState<RememberFormState, FormData>(rememberAnimal, {
    status: "idle",
    errors: {},
    kind: {},
    birth: { precision: "year" },
    death: { precision: "year" },
    attempt: 0,
  });
  const [step, setStep] = useState(1);
  const [moved, setMoved] = useState(false);
  const [missing, setMissing] = useState<Partial<Record<AnimalField, string>>>({});
  const [live, setLive] = useState<LiveMemory>({ name: "", years: null, words: "" });
  const [photo, setPhoto] = useState<FormPhoto | null>(null);
  const [seenAttempt, setSeenAttempt] = useState(state.attempt);

  // Tras un envío con error se abre el paso que lo tiene antes de pintar, para llevar ahí el foco.
  if (state.attempt !== seenAttempt) {
    setSeenAttempt(state.attempt);
    setMissing({});
    setMoved(false);
    setStep(stepOf(state));
  }
  useFocusResult(formRef, state);
  useEffect(() => {
    if (moved) labelRef.current?.focus();
  }, [step, moved]);

  const go = (next: number) => {
    setMoved(true);
    setStep(next);
  };
  const hasKind = (): boolean => {
    const errors = kindErrors(new FormData(formRef.current ?? undefined));
    setMissing(errors);
    if (Object.keys(errors).length === 0) return true;
    // Espera a que se pinten los errores para llevar el foco al primero.
    requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus();
    });
    return false;
  };
  const next = () => {
    if (step > 1 || hasKind()) go(step + 1);
  };
  const skipDates = () => {
    for (const name of ["birth_precision", "precision"]) {
      formRef.current?.querySelector<HTMLInputElement>(`input[name="${name}"][value="none"]`)?.click();
    }
    go(LAST_STEP);
  };
  // Enter antes del último paso avanza en vez de guardar a medias.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (isWide()) {
      if (!hasKind()) event.preventDefault();
      return;
    }
    if (step >= LAST_STEP) return;
    event.preventDefault();
    next();
  };
  const action = (formData: FormData) => {
    if (isWide()) appendPage(formData, photo);
    dispatch(formData);
  };
  // Un cuadro después: el calendario y las listas guardan su valor al terminar el evento.
  const refresh = () =>
    requestAnimationFrame(() => {
      if (formRef.current) setLive(describe(new FormData(formRef.current), today));
    });
  const off = (n: number) => step !== n || undefined;
  const title = (text: string) => (
    <h2 className={page.cardTitle}>
      <OptionalLabel>{text}</OptionalLabel>
    </h2>
  );

  return (
    <div className={page.wizard}>
      <div className={page.bar}>
        {step === 1 ? (
          <Link href="/mis-mascotas/nueva" className={page.round} aria-label={t.back}>
            <Icon name="arrowLeft" />
          </Link>
        ) : (
          <button type="button" className={page.round} onClick={() => go(step - 1)} aria-label={form.previous}>
            <Icon name="arrowLeft" />
          </button>
        )}
        <h1 className={page.barTitle}>{t.title}</h1>
      </div>
      <form
        ref={formRef}
        action={action}
        onSubmit={onSubmit}
        onChange={refresh}
        onClick={refresh}
        onKeyUp={refresh}
        noValidate
        className={page.form}
      >
        <div className={page.pageBar}>
          <Link href="/mis-mascotas/anteriores" className={page.round} aria-label={getMessages().farewell.memory.back}>
            <Icon name="arrowLeft" />
          </Link>
          <h1 className={page.pageTitle}>{t.title}</h1>
          <SubmitButton pendingLabel={form.submitting}>{t.page.save}</SubmitButton>
        </div>
        <div className={page.aside}>
          <MemoryCard pet={live} photo={photo} onPhoto={setPhoto} />
        </div>
        <div className={page.cards}>
          <div className={page.phoneOnly}>
            <Stepper current={step} icons={REMEMBER_ICONS} text={t.step(step, t.stepNames[step - 1] ?? "")} labelRef={labelRef} />
          </div>
          <FormMessage state={state} />
          {/* Todos los pasos quedan montados: lo escrito no se pierde al ir y volver. */}
          <div key={state.attempt} className={page.cards}>
            <section className={`${page.step} ${page.who}`} data-off={off(1)}>
              <h2 className={page.cardTitle}>{form.page.who}</h2>
              <KindFields uid={uid} values={state.kind} errors={{ ...state.errors.kind, ...missing }} catalog={catalog} hint wide />
            </section>
            <section className={`${page.step} ${styles.dates}`} data-off={off(2)}>
              {title(t.page.dates)}
              <section className={farewell.card} aria-label={t.born}>
                <DateFields
                  uid={uid}
                  prefix="birth_"
                  legend={<ByWidth phone={t.born} wide={t.page.born} />}
                  values={state.birth}
                  errors={state.errors.birth}
                  today={today}
                />
              </section>
              <section className={farewell.card} aria-label={getMessages().farewell.form.when}>
                <DateFields
                  uid={uid}
                  legend={<ByWidth phone={getMessages().farewell.form.when} wide={t.page.died} />}
                  values={state.death}
                  errors={state.errors.death}
                  today={today}
                />
              </section>
            </section>
            <section className={page.step} data-off={off(3)}>
              {title(t.page.words)}
              <WordsField
                id={`${uid}words`}
                label={<ByWidth phone={t.words} wide={t.page.wordsLabel} />}
                hint={<ByWidth phone={getMessages().farewell.form.wordsHint} wide="" />}
                placeholder={t.wordsPlaceholder}
                defaultValue={state.death.words}
                error={state.errors.death?.words}
              />
            </section>
          </div>
          <div className={page.actions}>
            {step < LAST_STEP ? (
              <>
                <Button block="mobile" onClick={next}>
                  {form.continue}
                </Button>
                {step === 2 ? (
                  <Button block="mobile" variant="ghost" onClick={skipDates}>
                    {form.skipStep}
                  </Button>
                ) : null}
              </>
            ) : (
              <SubmitButton block="mobile" pendingLabel={form.submitting}>
                {form.saveAndContinue}
              </SubmitButton>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
