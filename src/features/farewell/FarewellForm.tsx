"use client";

import { useActionState, useId, useRef, useState } from "react";
import type { IconName } from "@/design-system/icons";
import { Button, ButtonLink } from "@/design-system/primitives";
import { lifeYears } from "@/domain/animals/remembrance";
import { SheetFoot, WindowPage } from "@/features/documents/Sheet";
import { Boxes } from "@/features/forms/Boxes";
import { FormMessage } from "@/features/forms/FormMessage";
import phrase from "@/features/forms/Phrase.module.css";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import { farewell } from "./actions";
import { FarewellScene } from "./FarewellScene";
import { DateFields, WordsField } from "./Fields";
import type { FarewellFormState, FarewellValues } from "./form-state";
import { cleanWords, type ParsedDate, parseDate, readDateForm } from "./form-values";
import { Points } from "./Points";
import type { Them } from "./them";

export type FarewellPet = { id: string; name: string; them: Them; icon: IconName; photo?: string; birthDate: string | null };

/**
 * «Despedir a…» y, después, «Editar fecha y palabras» (maqueta aprobada el
 * 1 ene 2027): una noche con su foto entre dos velas. Todo es opcional; sus
 * años aparecen mientras se escriben.
 */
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
  const [state, action, pending] = useActionState<FarewellFormState, FormData>(farewell.bind(null, pet.id), {
    status: "idle",
    values: initial,
    attempt: 0,
  });
  useFocusResult(formRef, state);

  const describe = (values: FarewellValues) => {
    const date: ParsedDate = parseDate(values, today);
    return { dated: date.iso !== null, years: date.iso ? lifeYears(pet.birthDate, date.iso) : null, words: cleanWords(values.words) };
  };
  const [live, setLive] = useState(() => describe(initial));
  // Un cuadro después: el calendario y las listas guardan su valor al terminar el evento.
  const refresh = () =>
    requestAnimationFrame(() => {
      if (formRef.current) setLive(describe(readDateForm(new FormData(formRef.current))));
    });

  const back = { href: `/mis-mascotas/${pet.id}`, label: editing ? t.backToMemory : t.back };
  const { values, fieldErrors: errors } = state;

  return (
    <WindowPage
      sky="night"
      title={editing ? t.editTitle : t.title(pet.name)}
      back={back}
      scene={<FarewellScene name={pet.name} years={live.years} photo={pet.photo} icon={pet.icon} />}
    >
      <form ref={formRef} id={`${uid}form`} action={action} className={phrase.form} onChange={refresh} onClick={refresh} onKeyUp={refresh} noValidate>
        {editing ? null : <p>{t.intro}</p>}
        <FormMessage state={state} />
        <Boxes
          key={state.attempt}
          boxes={[
            {
              key: "date",
              icon: "calendar",
              label: t.when,
              text: live.dated ? t.when : "",
              open: true,
              optional: true,
              invalid: Boolean(errors?.date ?? errors?.month ?? errors?.year),
              panel: <DateFields boxed uid={uid} legend={t.howMuch} values={values} errors={errors} today={today} />,
            },
            {
              key: "words",
              icon: "heart",
              label: t.words(pet.them),
              text: live.words,
              open: true,
              optional: true,
              invalid: Boolean(errors?.words),
              panel: <WordsField boxed id={`${uid}words`} label={t.wordsLabel} placeholder={t.wordsPlaceholder} defaultValue={values.words} error={errors?.words} />,
            },
          ]}
        />
        {editing ? null : <Points tiles items={t.next} icons={["archive", "bell"]} />}
      </form>
      <SheetFoot>
        <ButtonLink variant="ghost" href={back.href}>
          {getMessages().ui.cancel}
        </ButtonLink>
        <Button type="submit" form={`${uid}form`} loading={pending} loadingLabel={t.saving}>
          {editing ? t.save : t.saveFirst}
        </Button>
      </SheetFoot>
    </WindowPage>
  );
}
