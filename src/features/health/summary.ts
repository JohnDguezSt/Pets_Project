import type { HealthRecord } from "@/server/health";
import type { PastWeight } from "./WeightDial";

export type HealthSummary = {
  lastVaccine: HealthRecord | null;
  lastWeight: HealthRecord | null;
  lastNote: HealthRecord | null;
  /** Pesos vigentes, del más reciente al más antiguo. */
  weights: HealthRecord[];
};

/**
 * Lo último de cada cosa. Solo cuenta lo vigente: lo anulado queda en el
 * Historial. Lo que viene lo dicen los recordatorios (features/agenda), que
 * también conocen lo atrasado.
 *
 * `records` llega ordenado de lo más reciente a lo más antiguo.
 */
export function summarize(records: readonly HealthRecord[]): HealthSummary {
  const active = records.filter((record) => record.status === "active");
  const vaccines = active.filter(
    (record) => record.kind === "vaccine" && record.vaccine,
  );

  const weights = active.filter(
    (record) => record.kind === "weight" && record.weight,
  );

  return {
    lastVaccine: vaccines[0] ?? null,
    lastWeight: weights[0] ?? null,
    lastNote: active.find((record) => record.kind === "note") ?? null,
    weights,
  };
}

/** Los últimos pesos vigentes, para comparar el nuevo. */
export const pastWeights = (records: readonly HealthRecord[]): PastWeight[] =>
  summarize(records)
    .weights.slice(0, 3)
    .map(({ occurredOn, weight }) => ({ on: occurredOn, grams: weight!.grams }));
