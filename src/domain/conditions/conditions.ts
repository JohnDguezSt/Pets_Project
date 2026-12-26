/** Afecciones y antecedentes: qué se registra y cómo se reconoce en el texto libre de antes. */

export const CONDITION_KINDS = ["condition", "allergy", "reaction", "surgery"] as const;
export type ConditionKind = (typeof CONDITION_KINDS)[number];

export const CONDITION_NAME_MAX = 80;
/** Lo mismo que cabía en el texto libre de antes: al clasificarlo no se pierde nada. */
export const CONDITION_NOTE_MAX = 500;

const SHARED = {
  allergy: ["Pollo", "Res", "Picadura de pulga", "Penicilina"],
  reaction: ["Vacuna", "Anestesia", "Antiinflamatorio"],
  surgery: ["Esterilización", "Fractura", "Cirugía de rodilla"],
} as const;

/** Afecciones frecuentes de cada especie, para no escribirlas; siempre se puede escribir otra. */
const CONDITIONS: Record<string, readonly string[]> = {
  perro: [
    "Soplo en el corazón",
    "Epilepsia",
    "Enfermedad renal",
    "Diabetes",
    "Hipotiroidismo",
    "Síndrome de Cushing",
    "Artrosis",
    "Cálculos en la orina",
  ],
  gato: [
    "Enfermedad renal",
    "Hipertiroidismo",
    "Diabetes",
    "Enfermedad del corazón",
    "Leucemia felina",
    "Inmunodeficiencia felina",
    "Artrosis",
  ],
  conejo: ["Problema de dientes"],
};

export const suggestedNames = (kind: ConditionKind, speciesSlug: string): readonly string[] =>
  kind === "condition" ? (CONDITIONS[speciesSlug] ?? []) : SHARED[kind];

/** Cada cosa del texto libre de antes: una por renglón, frase o punto y coma. */
export const splitAlerts = (text: string | null): string[] =>
  (text ?? "")
    .split(/\n|;|\.(?=\s|$)/)
    .map((item) => item.trim())
    .filter(Boolean);

/** El texto sin una de sus cosas; null si ya no queda nada. */
export function withoutAlert(text: string | null, item: string): string | null {
  const items = splitAlerts(text);
  const index = items.indexOf(item);
  if (index >= 0) items.splice(index, 1);
  return items.join("\n") || null;
}

/** Lo que la persona dice que es una cosa del texto de antes. */
export type AlertAnswer = "condition" | "allergy" | "past";

export type ConditionDraft = { kind: ConditionKind; name: string; resolved: boolean; year: string; note: string };

/** Pasa una cosa del texto de antes a los campos de un registro; la persona los revisa antes de guardar. */
export function draftFromAlert(item: string, answer: AlertAnswer): ConditionDraft {
  const year = item.match(/\b(?:19|20)\d{2}\b/)?.[0] ?? "";
  const words = item
    .replace(/^al[ée]rgic[ao] (?:al? |a las? |a los )?/i, "")
    .replace(/^alergias? (?:a las? |a los |al? )?/i, "")
    .replace(/[,\s]*(?:\b(?:desde|en)\s+(?:el\s+)?)?\b(?:19|20)\d{2}\b/i, "")
    .trim();
  const name = (words || item).replace(/^./, (letter) => letter.toLocaleUpperCase("es-MX"));
  const surgery = /cirug|operaci|operad|fractur|esteriliz|lesi[óo]n/i.test(item);
  return {
    kind: answer === "past" ? (surgery ? "surgery" : "condition") : answer,
    name: name.slice(0, CONDITION_NAME_MAX).trim(),
    resolved: answer === "past" && !surgery,
    year,
    // Un texto largo queda completo en la nota.
    note: name.length > CONDITION_NAME_MAX ? item : "",
  };
}
