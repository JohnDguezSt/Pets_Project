"use client";

import { type ReactNode, useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, Block } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { Sheet, SheetFoot } from "@/features/documents/Sheet";
import { Points } from "@/features/farewell/Points";
import { getMessages } from "@/i18n";
import type { Appointment } from "@/server/appointments";
import type { Veterinarian } from "@/server/veterinarians";
import { cancelAppointment } from "./actions";
import { VisitForm } from "./VisitForm";

/** Las ventanas para cambiar y cancelar una cita, y cómo abrirlas. `notify` muestra el aviso de lo que se hizo. */
export function useVisitWindow({
  today,
  vets,
  notify,
  onCancelled,
}: {
  today: string;
  vets: readonly Veterinarian[];
  notify: (text: string) => void;
  /** En lugar del aviso, cuando la pantalla ya no tiene qué mostrar. */
  onCancelled?: () => void;
}): { change: (visit: Appointment, petName: string) => void; cancel: (visit: Appointment, petName: string) => void; element: ReactNode } {
  const t = getMessages().visits;
  /** Al cerrar se conserva: la ventana se va con lo último que mostró. */
  const [target, setTarget] = useState<{ visit: Appointment; petName: string } | null>(null);
  const [open, setOpen] = useState<"change" | "cancel" | null>(null);
  /** Cambia en cada apertura: el formulario empieza con lo guardado. */
  const [session, setSession] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, run] = useTransition();

  const show = (window: "change" | "cancel") => (visit: Appointment, petName: string) => {
    setTarget({ visit, petName });
    setProblem(null);
    setSession((value) => value + 1);
    setOpen(window);
  };
  const hide = (window: "change" | "cancel") => () => setOpen((now) => (now === window ? null : now));
  const change = show("change");

  const visit = target?.visit;
  /** Su día ya pasó: no se cancela, se dice que no fueron. */
  const past = visit !== undefined && visit.date < today;
  const confirm = () =>
    run(async () => {
      if (!visit) return;
      const result = await cancelAppointment(visit.id, past).catch(() => ({ ok: false as const, message: t.errors.unexpected }));
      if (!result.ok) return setProblem(result.message);
      setOpen(null);
      if (onCancelled) onCancelled();
      else notify(t.cancelWindow.done);
    });

  const element = (
    <>
      <Sheet open={open === "change"} wide kicker={target?.petName} title={t.changeWindow.title} icon="calendar" onClose={hide("change")}>
        {visit ? (
          <VisitForm
            key={session}
            visit={visit}
            today={today}
            vets={vets}
            cancel={() => setOpen(null)}
            onSaved={() => {
              setOpen(null);
              notify(t.changeWindow.done);
            }}
          />
        ) : null}
      </Sheet>
      <Sheet
        open={open === "cancel"}
        kicker={target?.petName}
        title={past ? t.cancelWindow.missedTitle : t.cancelWindow.title}
        icon="ban"
        locked={pending}
        onClose={hide("cancel")}
      >
        <Block tone="tint">
          <Points items={past ? t.cancelWindow.points : [...t.cancelWindow.points, t.cancelWindow.tellClinic]} icons={["bell", "bookOpen", "phone"]} />
          {problem ? <Alert tone="danger" title={problem} announce="polite" /> : null}
        </Block>
        <SheetFoot>
          <Button variant="ghost" disabled={pending} onClick={() => setOpen(null)}>
            {t.cancelWindow.keep}
          </Button>
          <Button variant="secondary" disabled={pending} onClick={() => target && change(target.visit, target.petName)}>
            <Icon name="calendar" />
            {t.cancelWindow.changeDate}
          </Button>
          <Button variant="danger" loading={pending} loadingLabel={t.cancelWindow.working} onClick={confirm}>
            {past ? t.cancelWindow.confirmMissed : t.cancelWindow.confirm}
          </Button>
        </SheetFoot>
      </Sheet>
    </>
  );

  return { change, cancel: show("cancel"), element };
}
