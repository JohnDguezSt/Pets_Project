/**
 * Cada cuánto suele repetirse cada vacuna: ÚNICO lugar donde se cambian las
 * frecuencias. Son guías generales, consultadas el 26 dic 2026, y solo sirven para
 * sugerir una fecha que la persona acepta o cambia.
 *
 * [PENDIENTE] Que las revise un veterinario, sobre todo: múltiple cada año o cada
 * 3; moquillo, parvovirus y triple felina cada 3 años (las guías) frente a las
 * etiquetas de Latinoamérica; y las 3 semanas entre dosis de cachorro (dan de 2 a 4).
 *
 * Lo que no está aquí no se sugiere: conejos, aves, roedores, reptiles, peces y
 * granja, y las vacunas contra giardia y coronavirus.
 */
export type VaccineSource = { name: string; url: string };

/**
 * Lo que puede traer una vacuna combinada. Las claves se guardan: no se renombran.
 * `as`: la vacuna suelta a la que equivale. `yearly`: hace que la combinada vaya cada año.
 */
export const vaccineParts = {
  distemper: { label: "Moquillo", as: "Moquillo" },
  parvovirus: { label: "Parvovirus", as: "Parvovirus" },
  hepatitis: { label: "Hepatitis (adenovirus)" },
  parainfluenza: { label: "Parainfluenza" },
  lepto: { label: "Leptospirosis", as: "Leptospirosis", yearly: true },
  coronavirus: { label: "Coronavirus" },
  rhinotracheitis: { label: "Rinotraqueítis" },
  calicivirus: { label: "Calicivirus" },
  panleukopenia: { label: "Panleucopenia" },
  leukemia: { label: "Leucemia felina", as: "Leucemia felina", yearly: true },
  chlamydia: { label: "Clamidia", yearly: true },
  rabies: { label: "Rabia", as: "Rabia", yearly: true },
} as const satisfies Record<string, { label: string; as?: string; yearly?: boolean }>;
export type VaccinePart = keyof typeof vaccineParts;

export type VaccineRule = {
  /** Nombres para completar el campo. */
  names: readonly string[];
  /** Cómo se reconoce lo escrito, sin acentos y en minúsculas. */
  match: RegExp;
  /** Años entre refuerzos. */
  every: number;
  /** Otras frecuencias que la persona puede elegir, si las fuentes no coinciden. */
  options?: readonly number[];
  /** De qué depende elegir otra. */
  note?: string;
  /** Es una combinada: lo que puede incluir, en el orden en que se pregunta. */
  parts?: readonly VaccinePart[];
  /** Días hasta la segunda dosis; sin él, basta una para empezar. */
  secondDoseDays?: number;
  /** Las crías repiten la dosis hasta esta edad, en semanas. */
  youngUntilWeeks?: number;
  /** Aplicada antes de esta edad, en meses, lleva otra al cumplirla. */
  againAtMonths?: number;
  source: VaccineSource;
};

const NOM_011 = {
  name: "Norma oficial mexicana",
  url: "https://dof.gob.mx/normasOficiales/4570/salud/salud.htm",
};
const AAHA_DOGS = {
  name: "AAHA 2022",
  url: "https://www.aaha.org/resources/2022-aaha-canine-vaccination-guidelines/recommendations-for-core-and-noncore-canine-vaccines/",
};
const AAHA_CATS = {
  name: "AAHA y AAFP 2020",
  url: "https://www.aaha.org/resources/2020-aahaaafp-feline-vaccination-guidelines/core-vaccines-for-pet-cats/",
};
const FERRETS = {
  name: "Asociación Americana del Hurón",
  url: "https://ferret.org/pdfs/health/AFA_Vaccination_Policy_March2026.pdf",
};
const HORSES = {
  name: "AAEP 2026",
  url: "https://aaep.org/wp-content/uploads/2020/05/Revised-Adult-Horse-Vaccine-Chart-FINAL-2026.pdf",
};

/** NOM-011-SSA2-2011, 8.3.2.1: desde el primer mes, otra a los tres meses y después cada año. */
const RABIES: VaccineRule = { names: ["Rabia"], match: /rabi/, every: 1, againAtMonths: 3, source: NOM_011 };

/** Por especie (`taxa.slug`). */
export const vaccineSchedule: Readonly<Record<string, readonly VaccineRule[]>> = {
  perro: [
    RABIES,
    {
      names: ["Múltiple"],
      match: /mult|triple|cuadruple|quintuple|sextuple|septuple|octuple|puppy|dhpp|dhlpp|da2pp|dapp/,
      parts: ["distemper", "parvovirus", "hepatitis", "parainfluenza", "lepto", "coronavirus", "rabies"],
      every: 1,
      options: [1, 3],
      note: "Si no incluye leptospira, puede ser cada 3 años.",
      secondDoseDays: 21,
      youngUntilWeeks: 16,
      source: AAHA_DOGS,
    },
    {
      names: ["Parvovirus", "Moquillo"],
      match: /moquillo|parvo|distemper/,
      every: 3,
      options: [1, 3],
      note: "En Latinoamérica la etiqueta suele pedirla más seguido.",
      secondDoseDays: 21,
      youngUntilWeeks: 16,
      source: AAHA_DOGS,
    },
    { names: ["Bordetella (tos de las perreras)"], match: /bordet|perreras/, every: 1, source: AAHA_DOGS },
    { names: ["Leptospirosis"], match: /lepto/, every: 1, secondDoseDays: 21, youngUntilWeeks: 16, source: AAHA_DOGS },
  ],
  gato: [
    RABIES,
    {
      names: ["Triple felina"],
      match: /mult|triple|cuadruple|quintuple|panleuco|rinotraq|calici/,
      parts: ["rhinotracheitis", "calicivirus", "panleukopenia", "leukemia", "chlamydia", "rabies"],
      every: 3,
      options: [1, 3],
      note: "Si sale de casa o va a pensión, puede ser cada año.",
      secondDoseDays: 21,
      youngUntilWeeks: 16,
      source: AAHA_CATS,
    },
    {
      names: ["Leucemia felina"],
      match: /leucemia|felv/,
      every: 1,
      options: [1, 2],
      note: "Con poco riesgo de contagio, puede ser cada 2 años.",
      secondDoseDays: 21,
      youngUntilWeeks: 16,
      source: AAHA_CATS,
    },
  ],
  huron: [
    { names: ["Rabia"], match: /rabi/, every: 1, source: FERRETS },
    { names: ["Moquillo"], match: /moquillo|distemper/, every: 1, secondDoseDays: 21, youngUntilWeeks: 14, source: FERRETS },
  ],
  caballo: [
    { names: ["Rabia"], match: /rabi/, every: 1, source: HORSES },
    { names: ["Tétanos"], match: /tetan/, every: 1, secondDoseDays: 28, source: HORSES },
    {
      names: ["Encefalitis equina", "Virus del Nilo"],
      match: /encefal|nilo/,
      every: 1,
      note: "Donde hay mosquitos todo el año, puede ser cada 6 meses.",
      secondDoseDays: 28,
      source: HORSES,
    },
    {
      names: ["Influenza equina"],
      match: /influenza/,
      every: 1,
      note: "Si convive con muchos caballos, puede ser cada 6 meses.",
      secondDoseDays: 28,
      source: HORSES,
    },
  ],
};
