import "server-only";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { careQuestions } from "@/domain/care/suggest";
import { newQuestions, upcomingVisit } from "@/features/visits/visit-view";
import type { AnimalDetail } from "@/server/animals";
import { listMyAppointments } from "@/server/appointments";
import { getCareState } from "@/server/care";
import { listConditions } from "@/server/conditions";
import { listHealthRecords } from "@/server/health";
import { carePet } from "./care-pet";

/**
 * Las preguntas con las que empieza una cita nueva: lo que se marcó en «Vacunas y
 * revisiones» y no va ya en su próxima cita. Se leen aquí, nunca de la dirección.
 */
export async function visitQuestions(animal: AnimalDetail, timeZone: string, all = false) {
  const [records, conditions, state, visits] = await Promise.all([
    listHealthRecords(animal.id),
    listConditions(animal.id),
    getCareState(animal.id, timeZone),
    listMyAppointments(),
  ]);
  if (!state) return { questions: [], vaccinesOnly: false };
  const today = toIsoDate(todayIn(timeZone));
  const { questions, vaccinesOnly } = careQuestions(carePet(animal, records, conditions), state, today, all);
  return { questions: newQuestions(questions, upcomingVisit(visits, animal.id, today)?.questions), vaccinesOnly };
}
