import { getMessages } from "@/i18n";
import type { Appointment, VisitReason } from "@/server/appointments";
import type { Veterinarian } from "@/server/veterinarians";

export const VISIT_REASONS = ["checkup", "vaccines", "sick", "follow_up", "studies", "surgery", "other"] as const satisfies readonly VisitReason[];
/** Los mismos límites que la base. */
export const MAX_QUESTIONS = 20;
export const MAX_LINE = 200;
/** Hasta cuándo se puede agendar; la base admite unos días más. */
export const MAX_DAYS_AHEAD = 1095;

export const visitHref = (visit: Pick<Appointment, "id" | "animalId">) => `/mis-mascotas/${visit.animalId}/citas/${visit.id}` as const;

/** Para agendar con el motivo ya puesto. */
export const boosterHref = (animalId: string, vaccine: string) =>
  `/mis-mascotas/${animalId}/registrar/cita?motivo=vacunas&detalle=${encodeURIComponent(getMessages().visits.form.boosterOf(vaccine))}` as const;

export const isReason = (value: unknown): value is VisitReason => VISIT_REASONS.some((reason) => reason === value);

/** El veterinario guardado de una cita. Si se eliminó y se volvió a guardar, se reconoce por su nombre. */
export const vetOf = (visit: Pick<Appointment, "veterinarianId" | "veterinarian">, vets: readonly Veterinarian[]) => {
  const name = visit.veterinarian?.toLocaleLowerCase("es-MX");
  return vets.find((vet) => vet.id === visit.veterinarianId) ?? vets.find((vet) => vet.name.toLocaleLowerCase("es-MX") === name) ?? null;
};
