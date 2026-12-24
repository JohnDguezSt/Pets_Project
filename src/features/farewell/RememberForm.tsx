"use client";

import Link from "next/link";
import { type FormEvent, useActionState, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import styles from "@/features/animals/AnimalForm.module.css";
import type { AnimalField } from "@/features/animals/form-state";
import { KindFields, kindErrors } from "@/features/animals/KindFields";
import { Stepper } from "@/features/animals/Stepper";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { SpeciesCatalog } from "@/server/animals";
import { rememberAnimal } from "./actions";
import farewell from "./Farewell.module.css";
import { DateFields, WordsField } from "./Fields";
import { REMEMBER_ICONS, type RememberFormState } from "./remember-state";

const LAST_STEP = 3;

/** En qué paso está el primer error. */
const stepOf = ({ errors }: RememberFormState) =>
  errors.kind ? 1 : errors.birth || errors.death?.date || errors.death?.month || errors.death?.year ? 2 : LAST_STEP;

/** Registrar a quien ya falleció (maqueta de ajustes): nombre y especie, sus fechas y unas palabras. */
export function RememberForm({ catalog, today }: { catalog: SpeciesCatalog; today: string }) {
  const t = getMessages().farewell.remember;
  const form = getMessages().animalForm;
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const labelRef = useRef<HTMLParagraphElement>(null);
  const [state, action] = useActionState<RememberFormState, FormData>(rememberAnimal, {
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
  const next = () => {
    if (step === 1) {
      const errors = kindErrors(new FormData(formRef.current ?? undefined));
      setMissing(errors);
      if (Object.keys(errors).length > 0) {
        // Espera a que se pinten los errores para llevar el foco al primero.
        requestAnimationFrame(() => {
          formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus();
        });
        return;
      }
    }
    go(step + 1);
  };
  const skipDates = () => {
    for (const name of ["birth_precision", "precision"]) {
      formRef.current?.querySelector<HTMLInputElement>(`input[name="${name}"][value="none"]`)?.click();
    }
    go(LAST_STEP);
  };
  // Enter antes del último paso avanza en vez de guardar a medias.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (step >= LAST_STEP) return;
    event.preventDefault();
    next();
  };

  return (
    <div className={styles.wizard}>
      <div className={styles.bar}>
        {step === 1 ? (
          <Link href="/mis-mascotas/nueva" className={styles.round} aria-label={t.back}>
            <Icon name="arrowLeft" />
          </Link>
        ) : (
          <button type="button" className={styles.round} onClick={() => go(step - 1)} aria-label={form.previous}>
            <Icon name="arrowLeft" />
          </button>
        )}
        <h1 className={styles.barTitle}>{t.title}</h1>
      </div>
      <form ref={formRef} action={action} onSubmit={onSubmit} noValidate className={styles.form}>
        <Stepper current={step} icons={REMEMBER_ICONS} text={t.step(step, t.stepNames[step - 1] ?? "")} labelRef={labelRef} />
        <FormMessage state={state} />
        {/* Todos los pasos quedan montados: lo escrito no se pierde al ir y volver. */}
        <div key={state.attempt} className={styles.form}>
          <div className={styles.step} hidden={step !== 1}>
            <KindFields uid={uid} values={state.kind} errors={{ ...state.errors.kind, ...missing }} catalog={catalog} hint />
          </div>
          <div className={styles.step} hidden={step !== 2}>
            <section className={farewell.card} aria-label={t.born}>
              <DateFields uid={uid} prefix="birth_" legend={t.born} values={state.birth} errors={state.errors.birth} today={today} />
            </section>
            <section className={farewell.card} aria-label={getMessages().farewell.form.when}>
              <DateFields
                uid={uid}
                legend={getMessages().farewell.form.when}
                values={state.death}
                errors={state.errors.death}
                today={today}
              />
            </section>
          </div>
          <div className={styles.step} hidden={step !== 3}>
            <WordsField id={`${uid}words`} label={t.words} defaultValue={state.death.words} error={state.errors.death?.words} />
          </div>
        </div>
        <div className={styles.actions}>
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
      </form>
    </div>
  );
}
