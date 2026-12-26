"use client";

import { type FormEvent, Fragment, useActionState, useEffect, useId, useRef, useState } from "react";
import { lifeYears } from "@/domain/animals/remembrance";
import type { AnimalField } from "@/features/animals/form-state";
import { KindFields, kindErrors } from "@/features/animals/KindFields";
import { appendPhoto, type FormPhoto, isWide, useFormPhoto } from "@/features/animals/useFormPhoto";
import { FormMessage } from "@/features/forms/FormMessage";
import { ActionBar, fieldNote, FormButton, FormGroup, FormLink, FormShell } from "@/features/forms/FormShell";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { SpeciesCatalog } from "@/server/animals";
import { rememberAnimal } from "./actions";
import { DateFields, WordsField } from "./Fields";
import { cleanWords, parseDate, readDateForm } from "./form-values";
import { type LiveMemory, MemoryCard, MemoryPhoto } from "./MemoryCard";
import { REMEMBER_ICONS, type RememberFormState } from "./remember-state";

/** Todo se guarda junto al final, con la foto. */
const LAST_STEP = 4;

/** En qué paso está el primer error. */
const stepOf = ({ errors }: RememberFormState) =>
  errors.kind ? 1 : errors.birth || errors.death?.date || errors.death?.month || errors.death?.year ? 2 : errors.death?.words ? 3 : LAST_STEP;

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
 * Registrar a quien ya falleció: nombre y especie, sus fechas, unas palabras y
 * su foto. Por pasos en celular; en tableta y computadora, una página con su
 * marco, que se llena mientras se escribe.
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
  const picker = useFormPhoto({ photo, onPhoto: setPhoto });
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
    appendPhoto(formData, photo);
    dispatch(formData);
  };
  // Un cuadro después: el calendario y las listas guardan su valor al terminar el evento.
  const refresh = () =>
    requestAnimationFrame(() => {
      if (formRef.current) setLive(describe(new FormData(formRef.current), today));
    });
  const off = (n: number) => step !== n;
  const cancel = getMessages().ui.cancel;
  const back = { href: "/mis-mascotas/anteriores", label: getMessages().farewell.memory.back };
  const { errors } = state;

  return (
    <form ref={formRef} action={action} onSubmit={onSubmit} onChange={refresh} onClick={refresh} onKeyUp={refresh} noValidate>
      <FormShell
        progressRef={labelRef}
        tone="ink"
        title={t.title}
        text={t.text}
        back={back}
        phone={{
          title: t.stepTitles[step - 1] ?? t.title,
          back: step === 1 ? back : { onClick: () => go(step - 1), label: form.previous },
          art: REMEMBER_ICONS[step - 1] ?? "heart",
          progress: { step, of: REMEMBER_ICONS.length, label: t.step(step, t.stepNames[step - 1] ?? "") },
        }}
        panel={<MemoryCard pet={live} url={photo?.url} picker={picker} />}
        panelActions={
          <>
            <FormButton look="solid" type="submit" pendingLabel={form.submitting}>
              {t.page.save}
            </FormButton>
            <FormLink look="outline" href={back.href}>
              {cancel}
            </FormLink>
          </>
        }
        message={<FormMessage state={state} />}
      >
        {/* Todos los pasos quedan montados: lo escrito no se pierde al ir y volver. */}
        <Fragment key={state.attempt}>
          <FormGroup icon="heart" title={t.stepTitles[0]} tone="tint" off={off(1)}>
            <KindFields uid={uid} values={state.kind} errors={{ ...errors.kind, ...missing }} catalog={catalog} remembered />
          </FormGroup>
          <FormGroup icon="calendar" title={t.page.dates} tone="accent" off={off(2)}>
            <DateFields uid={uid} prefix="birth_" legend={t.page.born} values={state.birth} errors={errors.birth} today={today} brief />
            <DateFields uid={uid} legend={t.page.died} values={state.death} errors={errors.death} today={today} brief />
            <p className={fieldNote}>{t.page.datesHint}</p>
          </FormGroup>
          <FormGroup icon="stickyNote" title={t.page.words} tone="white" off={off(3)}>
            <WordsField
              id={`${uid}words`}
              label={t.page.wordsLabel}
              placeholder={t.wordsPlaceholder}
              defaultValue={state.death.words}
              error={errors.death?.words}
            />
          </FormGroup>
        </Fragment>
        <FormGroup icon="camera" title={t.stepTitles[3]} tone="tint" off={off(4)} phoneOnly>
          <MemoryPhoto url={photo?.url} picker={picker} />
        </FormGroup>
      </FormShell>
      {picker.element}
      <ActionBar
        show="phone"
        start={
          step === 1 ? (
            <FormLink look="quiet" href={back.href}>
              {cancel}
            </FormLink>
          ) : step < LAST_STEP ? (
            <FormButton look="quiet" onClick={next}>
              {form.skipStep}
            </FormButton>
          ) : null
        }
        main={
          step < LAST_STEP ? (
            <FormButton key="next" look="main" icon="arrowRight" onClick={next}>
              {form.continue}
            </FormButton>
          ) : (
            <FormButton key="save" look="main" type="submit" icon="check" pendingLabel={form.submitting}>
              {getMessages().farewell.form.save}
            </FormButton>
          )
        }
      />
      <ActionBar
        show="tablet"
        start={
          <FormLink look="quiet" href={back.href}>
            {cancel}
          </FormLink>
        }
        main={
          <FormButton look="main" type="submit" icon="check" pendingLabel={form.submitting}>
            {t.page.save}
          </FormButton>
        }
      />
    </form>
  );
}
