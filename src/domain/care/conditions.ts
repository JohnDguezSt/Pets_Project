import type { ConditionKind } from "@/domain/conditions/conditions";
import { findVaccineRule, fold } from "@/domain/vaccines/suggest";
import type { CareSource, CheckItem, ConditionItem } from "./catalog";

/**
 * Qué revisión suma cada antecedente: ÚNICO lugar donde se cambian estas reglas
 * (las generales, por edad y raza, van en `catalog.ts`). Consultadas el 26 dic 2026.
 *
 * Solo cuenta lo que confirmó su veterinario y tiene ahora; una sospecha suma una
 * pregunta para confirmarla. Lo que no está aquí se pregunta igual, sin decir cada
 * cuánto. La app no diagnostica.
 *
 * [PENDIENTE] Que las revise un veterinario.
 */
type ConditionRule = {
  /** Se guarda con la respuesta: no se renombra. */
  key: string;
  /** Como se ofrece al escribirla. */
  condition: string;
  /** Cómo se reconoce, sin acentos y en minúsculas. */
  match: RegExp;
  /** La revisión que suma. */
  name: string;
  /** Como se le pregunta al veterinario. */
  question: string;
  icon: CheckItem["icon"];
  /** Sin él, la frecuencia la define su veterinario. */
  every?: string;
  why: string;
  /** Meses para volver a sugerirla: el plazo más largo de la guía, o un año si no lo da. */
  again: number;
  /** Las generales que ya cubre, para no pedir dos veces lo mismo. */
  replaces?: readonly string[];
  /** Solo si toma medicina para esto. */
  medicated?: boolean;
  /** Sigue contando aunque ya haya pasado, porque suele volver. */
  returns?: boolean;
  source: CareSource;
};

const ENDOCRINE = "https://www.aaha.org/resources/2023-aaha-selected-endocrinopathies-of-dogs-and-cats-guidelines";
const RETROVIRUS = { name: "AAFP 2020", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC11135720" };

const ARTHRITIS: ConditionRule = {
  key: "condition_joints",
  condition: "Artrosis",
  match: /artrosis|artritis|displasia|dolor (cronico|articular|de (cadera|rodilla|espalda|articulaciones))/,
  name: "Revisión del dolor",
  question: "¿Cómo va su dolor y qué más podemos hacer?",
  icon: "weight",
  every: "cada 3 a 6 meses",
  why: "Para ver cómo se mueve y si el tratamiento le sigue funcionando.",
  again: 6,
  source: {
    name: "AAHA 2022",
    url: "http://www.aaha.org/wp-content/uploads/globalassets/02-guidelines/2022-pain-management/resources/2022-aaha-pain-management-guidelines-for-dog-and-cats_updated_060622.pdf",
  },
};

/** Por especie (`taxa.slug`). Si algo coincide con dos, vale la primera. */
export const conditionRules: Readonly<Record<string, readonly ConditionRule[]>> = {
  perro: [
    {
      key: "condition_heart",
      condition: "Soplo en el corazón",
      match: /soplo|valvula|cardi|^(?!.*gusano).*corazon/,
      name: "Ultrasonido del corazón",
      question: "¿Le toca un ultrasonido del corazón?",
      icon: "heart",
      every: "cada 6 a 12 meses",
      why: "Así se ve si el soplo avanza, aunque no tenga síntomas.",
      again: 12,
      replaces: ["heart_study", "heart_listen"],
      source: { name: "ACVIM 2019", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6524084/" },
    },
    {
      key: "condition_epilepsy",
      condition: "Epilepsia",
      match: /epilep|convuls/,
      name: "Sangre y nivel de su medicina",
      question: "¿Le medimos el nivel de su medicina para la epilepsia?",
      icon: "lightning",
      every: "cada 6 meses",
      why: "Es lo que se sugiere si toma fenobarbital.",
      again: 6,
      medicated: true,
      source: { name: "Grupo internacional de epilepsia veterinaria, 2015", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4552371" },
    },
    {
      key: "condition_kidney",
      condition: "Enfermedad renal",
      match: /\brenal|\brinon/,
      name: "Sangre, orina y presión",
      question: "¿Le toca revisar sangre, orina y presión por sus riñones?",
      icon: "drop",
      why: "Comparan los resultados para ver si avanza.",
      again: 12,
      replaces: ["blood_urine", "blood_pressure"],
      source: { name: "IRIS", url: "https://al.idexx.com/files/iris-pocket-guide-2.pdf" },
    },
    {
      key: "condition_diabetes",
      condition: "Diabetes",
      match: /diabet(?!.*insipida)/,
      name: "Control de su diabetes",
      question: "¿Cómo va su diabetes?",
      icon: "drop",
      why: "Revisan su peso, sus síntomas y su glucosa.",
      again: 12,
      source: {
        name: "AAHA 2026",
        url: "https://www.aaha.org/resources/2026-aaha-diabetes-management-guidelines-for-dogs/general-monitoring-considerations/",
      },
    },
    {
      key: "condition_thyroid",
      condition: "Hipotiroidismo",
      match: /(?<!hiper)tiroid/,
      name: "Medir su tiroides",
      question: "¿Le toca medir su tiroides?",
      icon: "drop",
      every: "cada 6 a 12 meses",
      why: "Es un análisis de sangre, cuando su dosis ya está ajustada.",
      again: 12,
      source: { name: "AAHA 2023", url: `${ENDOCRINE}/therapy/` },
    },
    {
      key: "condition_cushing",
      condition: "Síndrome de Cushing",
      match: /cushing/,
      name: "Control de Cushing",
      question: "¿Le toca su control de Cushing?",
      icon: "drop",
      every: "cada 3 a 6 meses",
      why: "Es lo que se sugiere si toma trilostano.",
      again: 6,
      medicated: true,
      source: { name: "AAHA 2023", url: "https://jaaha.kglmeridian.com/view/journals/aaha/59/3/article-p113.xml" },
    },
    ARTHRITIS,
    {
      key: "condition_stones",
      condition: "Cálculos en la orina",
      match: /urolit|^(?!.*(dental|diente|vesicula|biliar)).*(calculo|piedra)/,
      name: "Buscar cálculos nuevos",
      question: "¿Buscamos si tiene cálculos nuevos?",
      icon: "drop",
      every: "cada 3 a 6 meses",
      why: "Los de oxalato suelen volver. Se buscan con radiografías.",
      again: 6,
      returns: true,
      source: {
        name: "Manual Veterinario MSD",
        url: "https://www.msdvetmanual.com/urinary-system/urolithiasis-in-small-animals/urolithiasis-in-dogs",
      },
    },
  ],
  gato: [
    {
      key: "condition_kidney",
      condition: "Enfermedad renal",
      match: /\brenal|\brinon/,
      name: "Sangre, orina y presión",
      question: "¿Le toca revisar sangre, orina y presión por sus riñones?",
      icon: "drop",
      why: "La presión se mide siempre en gatos con enfermedad renal.",
      again: 12,
      replaces: ["cat_panel"],
      source: { name: "ISFM 2016", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC11148907" },
    },
    {
      key: "condition_thyroid",
      condition: "Hipertiroidismo",
      match: /(?<!hipo)tiroid/,
      name: "Revisión y análisis de tiroides",
      question: "¿Le toca su revisión y análisis de tiroides?",
      icon: "drop",
      every: "cada 6 meses",
      why: "Cuando su dosis ya está ajustada.",
      again: 6,
      replaces: ["cat_panel"],
      source: { name: "AAHA 2023", url: `${ENDOCRINE}/therapy-4/` },
    },
    {
      key: "condition_diabetes",
      condition: "Diabetes",
      match: /diabet(?!.*insipida)/,
      name: "Control completo de su diabetes",
      question: "¿Le toca el control completo de su diabetes?",
      icon: "drop",
      every: "cada 6 meses",
      why: "Sangre, orina, presión y tiroides. La glucosa, al menos cada 3 meses.",
      again: 6,
      replaces: ["cat_panel"],
      source: {
        name: "AAHA 2018, actualizada en 2022",
        url: "http://www.aaha.org/wp-content/uploads/globalassets/02-guidelines/diabetes/2018-aaha-diabetes-management-guidelines-2022-update.pdf",
      },
    },
    {
      key: "condition_heart",
      condition: "Enfermedad del corazón",
      match: /soplo|cardi|^(?!.*gusano).*corazon/,
      name: "Ultrasonido del corazón",
      question: "¿Le toca un ultrasonido del corazón?",
      icon: "heart",
      every: "cada año",
      why: "En la etapa inicial, para ver si cambia.",
      again: 12,
      replaces: ["heart_ultrasound"],
      source: { name: "ACVIM 2020", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7255676" },
    },
    {
      key: "condition_leukemia",
      condition: "Leucemia felina",
      match: /leucemia|\bfelv\b/,
      name: "Revisión y conteo de sangre",
      question: "¿Le toca su revisión y conteo de sangre por la leucemia?",
      icon: "shieldCheck",
      every: "cada 6 meses",
      why: "Y sangre y orina completas cada año.",
      again: 6,
      source: RETROVIRUS,
    },
    {
      key: "condition_immune",
      condition: "Inmunodeficiencia felina",
      match: /inmunodefic|\bfiv\b|\bvif\b|\bsida\b/,
      name: "Revisión general",
      question: "¿Le toca su revisión general por la inmunodeficiencia?",
      icon: "shieldCheck",
      every: "cada 6 meses",
      why: "Y sangre y orina cada año.",
      again: 6,
      source: RETROVIRUS,
    },
    ARTHRITIS,
  ],
  conejo: [
    {
      key: "condition_teeth",
      condition: "Problema de dientes",
      match: /diente|dental|muela/,
      name: "Revisión de dientes",
      question: "¿Cómo van sus dientes?",
      icon: "stethoscope",
      every: "cada 4 a 6 meses",
      why: "Suele necesitar seguimiento toda la vida.",
      again: 6,
      replaces: ["exam"],
      returns: true,
      source: {
        name: "Hospital MSPCA-Angell",
        url: "https://www.mspca.org/angell_services/managing-rabbit-dental-disease-and-owner-expectations-for-the-referring-veterinarian",
      },
    },
  ],
};

/** Lo que las sugerencias necesitan de cada antecedente. */
export type CareCondition = {
  id: string;
  kind: ConditionKind;
  name: string;
  suspected: boolean;
  resolved: boolean;
  onMedication: boolean;
  note: string | null;
};

const VET_DECIDES = "Su veterinario dice cada cuánto.";
const upper = (text: string) => text.replace(/^./, (letter) => letter.toLocaleUpperCase("es-MX"));
/** «Epilepsia» en medio de una frase; las siglas (FIV) se quedan igual. */
export const inSentence = (text: string) => text.replace(/^\p{Lu}(?!\p{Lu})/u, (letter) => letter.toLocaleLowerCase("es-MX"));
/** La respuesta a lo que no tiene regla se guarda con el registro del que salió. */
const ownKey = (prefix: string, id: string) => `${prefix}_${id.replaceAll("-", "")}`;

/** Lo que un antecedente suma a sus preguntas, o null si no cambia nada. */
export function conditionCare(species: string, condition: CareCondition): ConditionItem | null {
  const { id, kind, name, suspected, resolved, onMedication } = condition;
  const text = fold(name);
  const about = inSentence(name);

  if (kind === "reaction") {
    if (!/vacun/.test(text) && !findVaccineRule(species, name)) return null;
    return {
      kind: "condition",
      key: "condition_vaccine",
      name: "Cómo ponerle las próximas vacunas",
      question: "Ya tuvo una reacción a una vacuna. ¿Cómo le ponemos las próximas?",
      icon: "syringe",
      because: "reacción a una vacuna",
      every: "antes de cada vacuna",
      why: () => "Antes de cada vacuna. Su veterinario puede separarlas o darle algo antes.",
      // La guía es de perros: en las demás especies se pregunta sin citarla.
      source:
        species === "perro"
          ? {
              name: "AAHA 2022",
              url: "https://www.aaha.org/resources/2022-aaha-canine-vaccination-guidelines/postvaccination-adverse-events-and-reactions/",
            }
          : undefined,
    };
  }
  if (kind !== "condition") return null;

  if (suspected) {
    if (resolved) return null;
    return {
      kind: "condition",
      key: ownKey("confirm", id),
      name: `Confirmar: ${about}`,
      question: `¿Puede tener ${about}?`,
      icon: "circleHelp",
      toConfirm: true,
      why: () => "Lo anotaste como sospecha. Mientras no lo confirme su veterinario, no cambia sus revisiones.",
    };
  }

  const rule = conditionRules[species]?.find(({ match }) => match.test(text));
  if (resolved && !rule?.returns) return null;
  if (!rule || (rule.medicated && !onMedication)) {
    return {
      kind: "condition",
      key: ownKey("follow", id),
      name: `Seguimiento: ${about}`,
      question: `¿Cada cuánto conviene revisar su ${about}?`,
      icon: "stethoscope",
      because: about,
      why: () => `${rule ? "" : "No tenemos una guía para esto. "}Pregunta cada cuánto conviene revisarla.`,
    };
  }
  return {
    kind: "condition",
    key: rule.key,
    name: rule.name,
    question: rule.question,
    icon: rule.icon,
    because: about,
    every: rule.every,
    again: rule.again,
    replaces: rule.replaces,
    why: () => `${rule.every ? `${upper(rule.every)}.` : VET_DECIDES} ${rule.why}`,
    source: rule.source,
  };
}

/** Lo que suman todos juntos: dos antecedentes con la misma revisión la piden una sola vez. */
export function conditionItems(species: string, conditions: readonly CareCondition[]): ConditionItem[] {
  const items = conditions.flatMap((condition) => conditionCare(species, condition) ?? []);
  return items.filter((item, index) => items.findIndex(({ key }) => key === item.key) === index);
}

/** Afecciones frecuentes de la especie y cada cuánto suelen revisarse, para no escribirlas. */
export const commonConditions = (species: string) =>
  (conditionRules[species] ?? []).map(({ condition, every }) => ({
    value: condition,
    detail: every ? `Suele revisarse ${every}` : "Su veterinario dice cada cuánto",
  }));
