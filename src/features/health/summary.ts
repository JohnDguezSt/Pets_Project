import type { HealthRecord } from "@/server/health";

export type HealthSummary = {
  /** La próxima fecha que indicó el veterinario, de hoy en adelante. */
  nextVaccine: HealthRecord | null;
  lastVaccine: HealthRecord | null;
  lastWeight: HealthRecord | null;
  lastNote: HealthRecord | null;
  /** Pesos vigentes, del más reciente al más antiguo. */
  weights: HealthRecord[];
};

const vaccineKey = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLocaleLowerCase("es-MX");

/**
 * Resumen de salud (maqueta, sección 14). Solo cuenta lo vigente: lo anulado
 * queda en el Historial. La app no calcula fechas (D5): la próxima vacuna es
 * la fecha que anotó la persona, y de cada vacuna solo cuenta la aplicación
 * más reciente (una dosis nueva reemplaza la fecha que indicaba la anterior).
 *
 * `records` llega ordenado de lo más reciente a lo más antiguo.
 */
export function summarize(
  records: readonly HealthRecord[],
  today: string,
): HealthSummary {
  const active = records.filter((record) => record.status === "active");
  const vaccines = active.filter(
    (record) => record.kind === "vaccine" && record.vaccine,
  );

  const upcoming = upcomingVaccines(vaccines, today);

  const weights = active.filter(
    (record) => record.kind === "weight" && record.weight,
  );

  return {
    nextVaccine: upcoming[0] ?? null,
    lastVaccine: vaccines[0] ?? null,
    lastWeight: weights[0] ?? null,
    lastNote: active.find((record) => record.kind === "note") ?? null,
    weights,
  };
}

/**
 * Próximas fechas indicadas por el veterinario, de la más cercana a la más
 * lejana: de cada vacuna de cada animal cuenta solo la aplicación más
 * reciente, y solo fechas de hoy en adelante. `records` llega de lo más
 * reciente a lo más antiguo.
 */
export function upcomingVaccines(records: readonly HealthRecord[], today: string): HealthRecord[] {
  const latest = new Map<string, HealthRecord>();
  for (const record of records) {
    if (record.status !== "active" || !record.vaccine) continue;
    const key = `${record.animalId}:${vaccineKey(record.vaccine.name)}`;
    if (!latest.has(key)) latest.set(key, record);
  }
  return [...latest.values()]
    .filter((record) => record.vaccine!.nextDueOn !== null && record.vaccine!.nextDueOn >= today)
    .sort((a, b) => a.vaccine!.nextDueOn!.localeCompare(b.vaccine!.nextDueOn!));
}
