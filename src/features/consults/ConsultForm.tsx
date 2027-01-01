"use client";

import { type SubmitEvent, useId, useRef, useState, useTransition } from "react";
import { FormField } from "@/design-system/patterns";
import { Button, Input, Textarea } from "@/design-system/primitives";
import { OptionalLabel } from "@/features/animals/KindFields";
import { SheetFoot } from "@/features/documents/Sheet";
import { FormMessage } from "@/features/forms/FormMessage";
import { Extras } from "@/features/forms/Extras";
import phrase from "@/features/forms/Phrase.module.css";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { WeightField } from "@/features/health/HealthForm";
import { VetField, VetNames } from "@/features/vets/VetField";
import { getMessages } from "@/i18n";
import type { Veterinarian } from "@/server/veterinarians";
import { type ConsultProblem, type ConsultResult, type ConsultSource, correctConsult, recordConsult } from "./actions";
import { MAX_ANSWER, MAX_INSTRUCTIONS } from "./consult-view";

/** Lo guardado de una consulta, para corregirla. */
export type ConsultValues = {
  vet: string | null;
  instructions?: string | null;
  weight?: { value: number; unit: string } | null;
  questions: readonly { question: string; answer: string }[];
};

/**
 * «¿Cómo les fue?»: lo que indicó, quién los atendió, cuánto pesó y qué
 * respondió a cada pregunta. Nada es obligatorio.
 */
export function ConsultForm({
  target,
  values,
  vets,
  onSaved,
}: {
  /** Una consulta nueva, o la que se corrige. */
  target: ConsultSource | { animalId: string; consultId: string };
  values: ConsultValues;
  vets: readonly Veterinarian[];
  onSaved: (id: string) => void;
}) {
  const t = getMessages().consults;
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, run] = useTransition();
  const [problem, setProblem] = useState<(ConsultProblem & { status: "error" }) | { status: "idle"; fieldErrors?: undefined; answerErrors?: undefined }>({ status: "idle" });
  useFocusResult(formRef, problem);
  const correcting = "consultId" in target;
  const errors = problem.fieldErrors ?? {};

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    // La ventana puede estar dentro de otro formulario de React: su envío no es de aquel.
    event.stopPropagation();
    const data = new FormData(event.currentTarget);
    run(async () => {
      const result: ConsultResult = await (correcting ? correctConsult(target.animalId, target.consultId, data) : recordConsult(target, data)).catch(
        (): ConsultProblem => ({ ok: false, message: getMessages().visits.errors.unexpected }),
      );
      if (result.ok) onSaved(result.id);
      else setProblem({ ...result, status: "error" });
    });
  };

  return (
    <form ref={formRef} id={id} noValidate className={phrase.form} onSubmit={submit}>
      {problem.status === "error" ? <FormMessage state={problem} /> : null}
      <FormField id={`${id}instructions`} label={t.form.instructions} error={errors.instructions}>
        {(control) => (
          <Textarea
            {...control}
            name="instructions"
            rows={4}
            maxLength={MAX_INSTRUCTIONS}
            placeholder={t.form.instructionsPlaceholder}
            defaultValue={values.instructions ?? undefined}
          />
        )}
      </FormField>
      {values.questions.length > 0 ? (
        <div className={phrase.stack}>
          <h3 className={phrase.heading}>{t.questions}</h3>
          {values.questions.map(({ question, answer }, index) => (
            <FormField key={index} id={`${id}answer${index}`} label={question} error={problem.answerErrors?.[index]}>
              {(control) => (
                <Input {...control} name="answer" autoComplete="off" maxLength={MAX_ANSWER} placeholder={t.form.answerPlaceholder} defaultValue={answer} />
              )}
            </FormField>
          ))}
        </div>
      ) : null}
      <h3 className={phrase.heading}>{t.form.more}</h3>
      <Extras
        items={[
          {
            key: "vet",
            label: t.form.addVet,
            shown: Boolean(values.vet) || errors.vet !== undefined,
            content: (
              <FormField id={`${id}vet`} label={<OptionalLabel>{t.form.vet}</OptionalLabel>} error={errors.vet}>
                {(control) => (
                  <VetNames vets={vets}>
                    <VetField {...control} name="vet" placeholder={getMessages().visits.form.vetPlaceholder} defaultValue={values.vet ?? ""} />
                  </VetNames>
                )}
              </FormField>
            ),
          },
          {
            key: "weight",
            label: t.form.addWeight,
            shown: Boolean(values.weight) || errors.weight !== undefined,
            content: (
              <WeightField
                id={`${id}weight`}
                label={<OptionalLabel>{t.form.weight}</OptionalLabel>}
                previous={t.form.weightHint}
                values={values.weight ? { value: String(values.weight.value), unit: values.weight.unit } : {}}
                error={errors.weight}
              />
            ),
          },
        ]}
      />
      <p className={phrase.note}>{correcting ? getMessages().health.correctionKept : t.form.note}</p>
      <SheetFoot>
        <Button type="submit" form={id} loading={pending} loadingLabel={getMessages().health.saving}>
          {correcting ? getMessages().health.saveCorrection : t.form.submit}
        </Button>
      </SheetFoot>
    </form>
  );
}
