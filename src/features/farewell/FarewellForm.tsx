"use client";

import { useActionState, useId, useRef, useState } from "react";
import type { IconName } from "@/design-system/icons";
import { lifeYears } from "@/domain/animals/remembrance";
import { FormMessage } from "@/features/forms/FormMessage";
import { ActionBar, FormButton, FormGroup, FormLink, FormShell, fullField } from "@/features/forms/FormShell";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import { farewell } from "./actions";
import { DateFields, WordsField } from "./Fields";
import type { FarewellFormState, FarewellValues } from "./form-state";
import { cleanWords, parseDate, readDateForm } from "./form-values";
import { MemoryCard } from "./MemoryCard";
import { Points } from "./Points";
import type { Them } from "./them";

export type FarewellPet = { id: string; name: string; them: Them; icon: IconName; photo?: string; birthDate: string | null };

/** «Despedir a…» y, después, «Editar fecha y palabras». Todo es opcional; su marco se llena mientras se escribe. */
export function FarewellForm({
  pet,
  initial,
  editing,
  today,
}: {
  pet: FarewellPet;
  initial: FarewellValues;
  /** Ya se despidió: solo corrige los datos. */
  editing: boolean;
  /** Hoy para la persona (AAAA-MM-DD). */
  today: string;
}) {
  const t = getMessages().farewell.form;
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState<FarewellFormState, FormData>(farewell.bind(null, pet.id), {
    status: "idle",
    values: initial,
    attempt: 0,
  });
  useFocusResult(formRef, state);

  const describe = (values: FarewellValues) => ({
    name: pet.name,
    years: lifeYears(pet.birthDate, parseDate(values, today).iso),
    words: cleanWords(values.words),
  });
  const [live, setLive] = useState(() => describe(initial));
  // Un cuadro después: el calendario y las listas guardan su valor al terminar el evento.
  const refresh = () =>
    requestAnimationFrame(() => {
      if (formRef.current) setLive(describe(readDateForm(new FormData(formRef.current))));
    });

  const title = editing ? t.editTitle : t.title(pet.name);
  const text = editing ? undefined : t.intro;
  const back = { href: `/mis-mascotas/${pet.id}`, label: editing ? t.backToMemory : t.back };
  const cancel = getMessages().ui.cancel;
  const { values, fieldErrors: errors } = state;

  return (
    <form ref={formRef} action={action} onChange={refresh} onClick={refresh} onKeyUp={refresh} noValidate>
      <FormShell
        tone="ink"
        title={title}
        text={text}
        back={back}
        phone={{ title, back, art: "flower", text }}
        panel={<MemoryCard pet={live} url={pet.photo} icon={pet.icon} />}
        panelActions={
          <>
            <FormButton look="solid" type="submit" pendingLabel={t.saving}>
              {t.save}
            </FormButton>
            <FormLink look="outline" href={back.href}>
              {cancel}
            </FormLink>
          </>
        }
        message={<FormMessage state={state} />}
      >
        <FormGroup key={`date${state.attempt}`} icon="calendar" title={t.when} tone="accent">
          <DateFields uid={uid} legend={t.howMuch} values={values} errors={errors} today={today} />
        </FormGroup>
        <FormGroup key={`words${state.attempt}`} icon="stickyNote" title={t.words(pet.them)} tone="white">
          <div className={fullField}>
            <WordsField id={`${uid}words`} label={t.wordsLabel} defaultValue={values.words} error={errors?.words} />
          </div>
        </FormGroup>
        {editing ? null : (
          <FormGroup icon="heart" title={t.nextTitle} tone="tint">
            <Points items={t.next} icons={["bell", "house", "archive", "undo"]} />
          </FormGroup>
        )}
      </FormShell>
      <ActionBar
        start={
          <FormLink look="quiet" href={back.href}>
            {cancel}
          </FormLink>
        }
        main={
          <FormButton look="main" type="submit" icon="check" pendingLabel={t.saving}>
            {t.save}
          </FormButton>
        }
      />
    </form>
  );
}
