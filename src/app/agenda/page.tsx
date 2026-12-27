import type { Metadata } from "next";
import { Suspense } from "react";
import { appear } from "@/design-system/patterns";
import { AgendaLoading } from "@/features/agenda/AgendaLoading";
import { AgendaView } from "@/features/agenda/AgendaView";
import { loadReminders } from "@/features/agenda/load";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = { title: getMessages().agenda.title, robots: { index: false } };

/** Agenda: los recordatorios de todas las mascotas (maqueta aprobada el 25 dic 2026). */
export default function AgendaPage(props: PageProps<"/agenda">) {
  return (
    <AppShell current="agenda" tabBar>
      <Suspense fallback={<AgendaLoading />}>
        <Agenda {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Agenda({ searchParams }: PageProps<"/agenda">) {
  const user = await requireUser("/agenda");
  const [data, query] = await Promise.all([loadReminders(user.id, { history: true }), searchParams]);
  const pet = data.animals.find((animal) => animal.id === query.mascota)?.id ?? "all";
  return (
    <div className={appear}>
      <AgendaView data={data} initialPet={pet} />
      {/* Fuera de su página, porque la cita ya no está. */}
      <ArrivalToast message={query.aviso === "cita" ? getMessages().visits.cancelWindow.done : null} />
    </div>
  );
}
