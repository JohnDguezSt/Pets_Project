"use client";

import { useActionState, useId, useRef } from "react";
import { ButtonLink } from "@/design-system/primitives";
import { FormMessage } from "@/features/forms/FormMessage";
import { SubmitButton } from "@/features/forms/SubmitButton";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import { farewell } from "./actions";
import styles from "./Farewell.module.css";
import { DateFields, WordsField } from "./Fields";
import type { FarewellFormState, FarewellValues } from "./form-state";
import { Points } from "./Points";
import type { Them } from "./them";

/** «Despedir a…» y, después, «Editar fecha y palabras» (maqueta del hito 5). Todo es opcional. */
export function FarewellForm({
  animalId,
  them,
  initial,
  editing,
  today,
  cancelHref,
}: {
  animalId: string;
  them: Them;
  initial: FarewellValues;
  /** Ya se despidió: solo corrige los datos. */
  editing: boolean;
  /** Hoy para la persona (AAAA-MM-DD). */
  today: string;
  cancelHref: string;
}) {
  const t = getMessages().farewell.form;
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState<FarewellFormState, FormData>(farewell.bind(null, animalId), {
    status: "idle",
    values: initial,
    attempt: 0,
  });
  useFocusResult(formRef, state);

  const buttons = (
    <div className={styles.actions}>
      <SubmitButton block="mobile" pendingLabel={t.saving}>
        {t.save}
      </SubmitButton>
      <ButtonLink href={cancelHref} variant="secondary" block="mobile">
        {editing ? getMessages().ui.cancel : t.notNow}
      </ButtonLink>
    </div>
  );

  return (
    <form ref={formRef} action={action} noValidate className={styles.two}>
      <section className={styles.card}>
        {editing ? null : <p className={styles.muted}>{t.intro}</p>}
        <FormMessage state={state} />
        <Fields key={state.attempt} state={state} them={them} today={today} />
        {editing ? buttons : null}
      </section>
      {editing ? null : (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>{t.nextTitle}</h2>
          <Points items={t.next} />
          {buttons}
        </section>
      )}
    </form>
  );
}

function Fields({ state, them, today }: { state: FarewellFormState; them: Them; today: string }) {
  const t = getMessages().farewell.form;
  const uid = useId();
  const { values, fieldErrors: errors } = state;
  return (
    <>
      <DateFields uid={uid} legend={t.when} values={values} errors={errors} today={today} />
      <WordsField id={`${uid}words`} label={t.words(them)} defaultValue={values.words} error={errors?.words} />
    </>
  );
}
