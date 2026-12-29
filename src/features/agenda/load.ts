import "server-only";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { characterOf } from "@/features/characters/character";
import { addDays } from "@/features/treatments/schemas";
import { listAgendaDoses, listMyTutorAnimalIds } from "@/server/agenda";
import { getMyTimeZone, listMyAnimals } from "@/server/animals";
import { listMyAppointments } from "@/server/appointments";
import { listMyActiveVaccines } from "@/server/health";
import { listReminderStates } from "@/server/reminders";
import { listMyVeterinarians } from "@/server/veterinarians";
import { AHEAD_DAYS, buildReminders, DONE_DAYS, OVERDUE_DAYS, type RemindersData } from "./reminders";
import { zonedToUtc } from "./zoned";

/**
 * Los recordatorios de Inicio y de la Agenda. `history` trae también los días
 * anteriores (hechos y archivados), en otra consulta para que muchas tomas
 * pasadas no dejen fuera a las próximas.
 */
export async function loadReminders(userId: string, { history = false } = {}): Promise<RemindersData> {
  const timeZone = await getMyTimeZone(userId);
  const today = toIsoDate(todayIn(timeZone));
  const at = (days: number) => zonedToUtc(addDays(today, days), "00:00", timeZone);
  const recent = at(-OVERDUE_DAYS);
  const oldest = history ? at(-DONE_DAYS) : recent;
  const [animals, tutorOf, doses, older, vaccines, visits, vets, states] = await Promise.all([
    listMyAnimals(),
    listMyTutorAnimalIds(),
    listAgendaDoses(recent, at(AHEAD_DAYS + 1)),
    history ? listAgendaDoses(oldest, recent) : [],
    listMyActiveVaccines(),
    listMyAppointments(),
    listMyVeterinarians(),
    listReminderStates(oldest),
  ]);
  const mine = animals.map((animal) => {
    const { id, name, careGroup, speciesSlug, photoUrl } = animal;
    return { id, name, careGroup, speciesSlug, photoUrl, canMark: tutorOf.has(id), character: characterOf(animal) };
  });
  return {
    today,
    timeZone,
    animals: mine,
    vets,
    reminders: buildReminders({ doses: [...older, ...doses], vaccines, visits, states, animals: mine, timeZone, today, now: new Date() }),
  };
}
