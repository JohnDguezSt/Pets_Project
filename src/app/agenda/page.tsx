import type { Metadata } from "next";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { appear } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { AgendaLoading } from "@/features/agenda/AgendaLoading";
import { AgendaView } from "@/features/agenda/AgendaView";
import { nextNow } from "@/features/agenda/next-now";
import { loadReminders } from "@/features/agenda/load";
import { kindName, type RemindersData } from "@/features/agenda/reminders";
import { formatDayMonth } from "@/features/treatments/format";
import { NextEmpty } from "@/features/home/NextEmpty";
import { loadRecentCare } from "@/features/home/recent";
import { loadChores } from "@/features/routines/load";
import { RegisterButton } from "@/features/register/RegisterActions";
import { ArrivalToast } from "@/features/farewell/ArrivalToast";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = { title: getMessages().agenda.title, robots: { index: false } };

/** Agenda: los recordatorios de todas las mascotas (maqueta aprobada el 28 dic 2026). */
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
  const chores = await loadChores(data);
  return (
    <div className={appear}>
      <AgendaView data={data} chores={chores} initialPet={pet} rest={nextNow(data.reminders) ? null : await restOf(data)} />
      {/* Fuera de su página, porque la cita ya no está. */}
      <ArrivalToast message={query.aviso === "cita" ? getMessages().visits.cancelWindow.done : null} value={query.aviso} />
    </div>
  );
}

/** Sin nada para hoy: el último cuidado o lo próximo, y cómo agregar otro. */
async function restOf(data: RemindersData) {
  const t = getMessages();
  if (data.animals.length === 0)
    return (
      <NextEmpty
        title={t.agenda.empty.noPets}
        icon="pawPrint"
        kicker={false}
        action={
          <ButtonLink block variant="next" href="/mis-mascotas/nueva">
            <Icon name="plus" />
            {t.agenda.addPet}
          </ButtonLink>
        }
      >
        {t.agenda.noPetsHint}
      </NextEmpty>
    );
  const [last] = await loadRecentCare({ timeZone: data.timeZone, today: data.today, animals: data.animals, limit: 1 });
  const soon = data.reminders.find((item) => item.state === "pending");
  const animals = data.animals.map(({ id, name, photoUrl }) => ({ id, name, photoUrl }));
  if (!last && !soon)
    return (
      <NextEmpty title={t.home.next.firstCare} icon="heart" art="vaccine" action={<RegisterButton look="next" animals={animals} />}>
        {t.agenda.empty.pendingText}
      </NextEmpty>
    );
  return (
    <NextEmpty title={t.home.next.allDone} icon="check" action={<RegisterButton look="neutral" animals={animals} />}>
      {last ? (
        <>
          {t.home.next.last} {last.kind ? `${last.kind} · ` : null}
              <b>{last.title}</b>
          {last.sentence}
        </>
      ) : soon ? (
        <>
          {t.home.next.soon} {kindName(soon)} · <b>{soon.title}</b>, {formatDayMonth(soon.day)}
        </>
      ) : null}
    </NextEmpty>
  );
}
