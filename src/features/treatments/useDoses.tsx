"use client";

import { useState, useTransition } from "react";
import { ToastArea, useToast } from "@/design-system/patterns";
import { markDose } from "@/features/agenda/actions";
import { DoseSheet, type Sheet, UndoButton } from "@/features/agenda/DoseSheet";
import type { TodayDose } from "@/features/agenda/model";
import { getMessages } from "@/i18n";

/** Marcar, omitir y corregir las tomas de un tratamiento, con las mismas ventanas y reglas que la Agenda. */
export function useDoses(animalName: string) {
  const t = getMessages().agenda;
  const { toast, notify: show } = useToast();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [pending, run] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const what = (dose: TodayDose) => `${dose.medication} · ${animalName}`;
  const notify = (text: string, undo?: string) =>
    show(
      <>
        <span>{text}</span>
        {undo ? <UndoButton doseId={undo} onDone={notify} /> : null}
      </>,
    );
  const give = (dose: TodayDose) =>
    run(async () => {
      setError(null);
      const result = await markDose({ doseId: dose.id, status: "given" });
      if (result.ok) notify(t.toastGiven(what(dose)), result.id === dose.id ? dose.id : undefined);
      else if ("already" in result) setSheet({ kind: "already", dose, givenTime: result.already.givenAt });
      else setError(result.message);
    });

  return {
    give,
    pending,
    error,
    open: (dose: TodayDose) => setSheet({ kind: dose.canMark ? "mark" : "correct", dose }),
    /** Va una vez en quien lo usa. */
    element: (
      <>
        <ToastArea toast={toast} />
        <DoseSheet sheet={sheet} petName={() => animalName} onClose={() => setSheet(null)} onDone={notify} onSheet={setSheet} />
      </>
    ),
  };
}
