/**
 * Qué vacunas, revisiones y estudios conviene preguntar al veterinario: ÚNICO
 * lugar donde se cambian estas listas. Son guías generales, consultadas el 26 dic
 * 2026; la app nunca dice que algo falta, solo que se pregunte.
 *
 * Por raza solo entra lo que tiene una guía detrás. Para sumar otro dato del animal
 * se agrega a `CareFacts` y se usa en `when`. Lo que suman sus antecedentes va en
 * `conditions.ts`.
 *
 * [PENDIENTE] Que las revise un veterinario, sobre todo: desde qué edad un perro es
 * mayor (`SENIOR_YEARS` es un cálculo propio, no de la guía), leptospirosis,
 * leucemia felina, gusano del corazón según la zona y adultos sin cartilla.
 */
export type CareSource = { name: string; url: string };
export type DogSize = "small" | "medium" | "large";

/** Lo que cuenta la persona. Las claves se guardan: no se renombran. */
export type Trait =
  | "boarding"
  | "playmates"
  | "countryside"
  | "outdoors"
  | "outdoor_mates"
  | "events"
  | "none"
  | "pregnant";

/** Lo que se sabe del animal al decidir. */
export type CareFacts = {
  /** null: no se sabe su edad. */
  days: number | null;
  years: number | null;
  /** Sin acentos y en minúsculas. */
  breed: string;
  /** null: su raza no lo dice y no se ha preguntado. */
  size: DogSize | null;
  female: boolean;
  /** Solo si se sabe que no. */
  notSterilized: boolean;
  has: (trait: Trait) => boolean;
  /** Ya tiene anotado un preventivo de gusano del corazón. */
  heartwormGiven: boolean;
  /** Qué trae su última combinada: null si no tiene una. */
  combined: "known" | "unknown" | null;
};

type Item = {
  /** Se guarda con la respuesta: no se renombra. */
  key: string;
  name: string;
  /** Como se le pregunta al veterinario: así viaja a la cita. */
  question: string;
  when?: (facts: CareFacts) => boolean;
  why: (facts: CareFacts) => string;
  source: CareSource;
};
export type VaccineItem = Item & {
  kind: "vaccine";
  /** Nombre de su regla en `vaccineSchedule`: así se sabe si ya está anotada. */
  rule: string;
  /** Otros nombres que también la cubren. */
  also?: RegExp;
  /** Edad mínima, en días. */
  fromDays: number;
};
export type CheckItem = Item & {
  kind: "check";
  icon: "stethoscope" | "microscope" | "heart" | "shieldCheck" | "firstAid" | "image" | "weight" | "lightning" | "drop";
  /** Meses para volver a sugerirla; sin él, se hace una vez. */
  again?: number;
};
/** Lo que suma un antecedente suyo (`conditions.ts`). */
export type ConditionItem = {
  kind: "condition";
  key: string;
  name: string;
  question: string;
  icon: CheckItem["icon"] | "syringe" | "circleHelp";
  /** El antecedente del que sale, para decir «Por epilepsia». */
  because?: string;
  /** Es una sospecha: solo se pregunta si la tiene. */
  toConfirm?: boolean;
  /** «cada 6 meses»; sin él, lo define su veterinario. */
  every?: string;
  again?: number;
  /** Claves de las generales que ya cubre. */
  replaces?: readonly string[];
  why: () => string;
  source?: CareSource;
};
export type CatalogItem = VaccineItem | CheckItem;
export type CareItem = CatalogItem | ConditionItem;

const NOM_011 = { name: "Norma oficial mexicana", url: "https://dof.gob.mx/normasOficiales/4570/salud/salud.htm" };
const AAHA_VACCINES = {
  name: "AAHA 2022",
  url: "https://www.aaha.org/resources/2022-aaha-canine-vaccination-guidelines/recommendations-for-core-and-noncore-canine-vaccines/",
};
const AAHA_LEPTO = { name: "AAHA 2022", url: "https://www.aaha.org/resources/2022-aaha-canine-vaccination-guidelines/faqs-6/" };
const AAHA_CATS = {
  name: "AAHA y AAFP 2020",
  url: "https://www.aaha.org/resources/2020-aahaaafp-feline-vaccination-guidelines/core-vaccines-for-pet-cats/",
};
const WSAVA = {
  name: "WSAVA 2024",
  url: "https://wsava.org/wp-content/uploads/2024/05/2024-Guidelines-for-the-Vaccination-of-Dogs-and-Cats.pdf",
};
const FERRETS = { name: "Asociación Americana del Hurón", url: "https://ferret.org/pdfs/health/AFA_Vaccination_Policy_March2026.pdf" };
const HORSES = { name: "AAEP 2026", url: "https://aaep.org/wp-content/uploads/2020/05/Revised-Adult-Horse-Vaccine-Chart-FINAL-2026.pdf" };
const AAHA_TESTS = { name: "AAHA 2019", url: "https://www.aaha.org/resources/life-stage-canine-2019/diagnostic-testing-for-each-life-stage/" };
const AAHA_SENIOR_EXAM = {
  name: "AAHA 2019",
  url: "https://www.aaha.org/resources/life-stage-canine-2019/canine-life-stage-calculator/canine-life-stage-senior/",
};
const AAHA_SENIOR = { name: "AAHA 2023", url: "https://www.aaha.org/resources/2023-aaha-senior-care-guidelines-for-dogs-and-cats/" };
const CATS_BY_AGE = { name: "AAHA y AAFP 2021", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10812130/" };
const CAPC = { name: "CAPC", url: "https://capcvet.org/guidelines/general-guidelines/" };
const FERRET_CARE = { name: "Universidad de Illinois", url: "https://vetmed.illinois.edu/2020/06/09/preventive-health-care-in-the-stinky-weasel/" };
const RABBITS = { name: "House Rabbit Society", url: "https://rabbit.org/health/why-regular-veterinary-visits-are-essential-for-rabbit-health/" };
const MSD_RABBITS = { name: "Manual Veterinario MSD", url: "https://www.msdvetmanual.com/all-other-pets/rabbits/routine-health-care-of-rabbits" };

/** Tamaño según la raza, sin acentos. Las que no están aquí se preguntan. */
const SIZES: readonly (readonly [DogSize, RegExp])[] = [
  [
    "small",
    /chihuahua|salchicha|\bpug\b|cavalier|shih tzu|yorkshire|yorkipoo|bichon|maltipoo|poodle (toy|miniatura)|pomerania|(pinscher|schnauzer) miniatura|pequines|papillon|lhasa|boston terrier|jack russell|west highland|cairn terrier|toy ruso|crestado chino/,
  ],
  [
    "large",
    /pastor (aleman|belga|blanco suizo|holandes|de anatolia|de asia|del caucaso|de beauce)|doberman|samoyedo|labrador|golden retriever|\bboxer\b|rottweiler|gran danes|san bernardo|weimaraner|setter|akita|husky|malamute|mastin|bullmastiff|cane corso|dogo (argentino|de burdeos)|fila brasileiro|boyero de berna|gran boyero|terranova|leonberger|presa canario|rhodesian|poodle estandar|schnauzer gigante|galgo (espanol|ingles)|greyhound|lebrel|calupoh|pointer ingles|braco (aleman|italiano)|san huberto|tosa inu/,
  ],
  [
    "medium",
    /corgi|beagle|cocker|border collie|bulldog (ingles|frances)|pitbull|basset hound|^schnauzer$|pastor australiano|shar pei|staffordshire|whippet|brittany|spaniel breton|chow chow|ganadero australiano/,
  ],
];
export const sizeOfBreed = (breed: string): DogSize | null => SIZES.find(([, names]) => names.test(breed))?.[0] ?? null;

/** Desde cuándo es mayor: tres cuartos de la vida media de su tamaño. Sin tamaño, el de en medio. */
const SENIOR_YEARS: Record<DogSize, number> = { small: 10, medium: 9, large: 8 };
const SIZE_NAMES: Record<DogSize, string> = { small: "chico", medium: "mediano", large: "grande" };
const seniorDog = ({ years, size }: CareFacts) => years !== null && years >= SENIOR_YEARS[size ?? "medium"];
const between = (years: number | null, from: number, to = Infinity) => years !== null && years >= from && years < to;

const DEEP_CHEST = /gran danes|san bernardo|weimaraner|setter irlandes|basset hound|doberman|poodle estandar/;

/** Preventivo, no la prueba: se sugiere solo como pregunta (guías consultadas el 31 dic 2026). */
const heartwormPrevention = (source: CareSource): CheckItem => ({
  kind: "check",
  key: "heartworm_prevention",
  name: "Preventivo de gusano del corazón",
  question: "¿Necesita un preventivo de gusano del corazón?",
  icon: "heart",
  when: ({ heartwormGiven, days }) => !heartwormGiven && (days === null || days >= 56),
  why: () => "Lo contagian los mosquitos y depende de la zona. Suele darse cada mes, y antes de empezar puede necesitar una prueba.",
  source,
});

/** Por especie (`taxa.slug`), en el orden en que se muestran. */
export const careCatalog: Readonly<Record<string, readonly CatalogItem[]>> = {
  perro: [
    {
      kind: "vaccine",
      key: "vaccine_rabies",
      name: "Rabia",
      question: "¿Le toca la vacuna contra la rabia?",
      rule: "Rabia",
      fromDays: 30,
      why: () => "Para todos los perros. La norma mexicana la pide cada año.",
      source: NOM_011,
    },
    {
      kind: "vaccine",
      key: "vaccine_multiple",
      name: "Múltiple",
      question: "¿Le toca la vacuna múltiple?",
      rule: "Múltiple",
      also: /moquillo|parvo|distemper/,
      fromDays: 42,
      why: ({ days }) =>
        `Para todos los perros. Protege de moquillo y parvovirus.${days !== null && days < 112 ? " De cachorro lleva varias dosis, hasta los 4 meses." : ""}`,
      source: AAHA_VACCINES,
    },
    {
      kind: "vaccine",
      key: "vaccine_lepto",
      name: "Leptospirosis",
      question: "¿Le toca la vacuna contra la leptospirosis?",
      rule: "Leptospirosis",
      fromDays: 84,
      why: ({ has, combined }) =>
        `Para casi todos los perros. ${combined === "known" ? "Su última múltiple no la incluye." : "A veces ya viene en la múltiple: revisa la etiqueta en su cartilla."}${has("countryside") || has("boarding") ? " Por cómo vive, puede tener más contacto con ella." : ""}`,
      source: AAHA_LEPTO,
    },
    {
      kind: "vaccine",
      key: "vaccine_bordetella",
      name: "Bordetella (tos de las perreras)",
      question: "¿Le toca la vacuna contra la bordetella?",
      rule: "Bordetella (tos de las perreras)",
      fromDays: 56,
      when: ({ has }) => has("boarding") || has("playmates"),
      why: () => "Porque convive con otros perros.",
      source: AAHA_VACCINES,
    },
    {
      kind: "check",
      key: "exam",
      name: "Revisión cada 6 meses",
      question: "¿Cada cuánto conviene su revisión ahora que es mayor?",
      icon: "stethoscope",
      again: 6,
      when: seniorDog,
      why: ({ size }) =>
        size
          ? `Un perro ${SIZE_NAMES[size]} suele considerarse mayor desde los ${SENIOR_YEARS[size]} años.`
          : "Un perro suele considerarse mayor entre los 8 y los 10 años, según su tamaño.",
      source: AAHA_SENIOR_EXAM,
    },
    {
      kind: "check",
      key: "blood_urine",
      name: "Estudios de sangre y orina",
      question: "¿Le hacemos estudios de sangre y orina?",
      icon: "microscope",
      again: 12,
      when: seniorDog,
      why: () => "En perros mayores se sugieren cada 6 a 12 meses.",
      source: AAHA_TESTS,
    },
    {
      kind: "check",
      key: "blood_pressure",
      name: "Presión arterial",
      question: "¿Le medimos la presión?",
      icon: "heart",
      again: 12,
      when: seniorDog,
      why: () => "En perros mayores se sugiere medirla cada año.",
      source: AAHA_SENIOR,
    },
    {
      kind: "check",
      key: "heartworm",
      name: "Prueba de gusano del corazón",
      question: "¿Le toca la prueba de gusano del corazón?",
      icon: "shieldCheck",
      again: 12,
      when: ({ years }) => between(years, 1),
      why: () => "Es una prueba de sangre que se sugiere cada año. Depende de la zona y de si toma preventivo.",
      source: AAHA_TESTS,
    },
    {
      kind: "check",
      key: "heart_study",
      name: "Estudio del corazón",
      question: "¿Le hacemos el estudio del corazón que se sugiere para dóberman?",
      icon: "heart",
      again: 12,
      when: ({ years, breed }) => between(years, 3) && /doberman/.test(breed),
      why: () => "En dóberman se sugiere cada año desde los 3: un ultrasonido y un registro de 24 horas.",
      source: { name: "Guía europea de cardiología", url: "https://epub.ub.uni-muenchen.de/53014/" },
    },
    {
      kind: "check",
      key: "heart_listen",
      name: "Escuchar su corazón",
      question: "¿Cómo se escucha su corazón?",
      icon: "heart",
      again: 12,
      when: ({ years, breed }) => between(years, 1) && /cavalier|salchicha|poodle (toy|miniatura)/.test(breed),
      why: () => "En su raza se sugiere cada año. Es parte de la revisión normal.",
      source: { name: "ACVIM 2019", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6524084/" },
    },
    {
      kind: "check",
      key: "breathing",
      name: "Prueba de respiración",
      question: "¿Respira bien para su raza?",
      icon: "stethoscope",
      again: 24,
      when: ({ years, breed }) => between(years, 1) && /bulldog (ingles|frances)|\bpug\b/.test(breed),
      why: () => "Para razas de cara corta. Lo escuchan antes y después de caminar.",
      source: { name: "Royal Kennel Club", url: "https://www.royalkennelclub.com/rfgs" },
    },
    {
      kind: "check",
      key: "joint_xray",
      name: "Radiografías de articulaciones",
      question: "¿Conviene tomarle radiografías de las articulaciones?",
      icon: "image",
      when: ({ years, size }) => between(years, 1, 4) && size === "large",
      why: () => "En perros grandes y jóvenes, algunos veterinarios las sugieren para ver cómo van sus articulaciones.",
      source: AAHA_TESTS,
    },
    {
      kind: "check",
      key: "gastropexy",
      name: "Prevenir la torsión del estómago",
      question: "¿Conviene prevenir la torsión del estómago con una cirugía?",
      icon: "firstAid",
      when: ({ years, breed, notSterilized }) => notSterilized && !between(years, 8) && DEEP_CHEST.test(breed),
      why: () => "En razas de pecho profundo se puede prevenir con una cirugía, a veces al esterilizar.",
      source: {
        name: "Universidad de Cornell",
        url: "https://www.vet.cornell.edu/departments-centers-and-institutes/riney-canine-health-center/canine-health-topics/gastric-dilatation-volvulus-gdv-or-bloat",
      },
    },
    heartwormPrevention(CAPC),
  ],
  gato: [
    {
      kind: "vaccine",
      key: "vaccine_rabies",
      name: "Rabia",
      question: "¿Le toca la vacuna contra la rabia?",
      rule: "Rabia",
      fromDays: 30,
      why: () => "Para todos los gatos. La norma mexicana la pide cada año.",
      source: NOM_011,
    },
    {
      kind: "vaccine",
      key: "vaccine_triple",
      name: "Triple felina",
      question: "¿Le toca la vacuna triple felina?",
      rule: "Triple felina",
      fromDays: 42,
      why: () => "Para todos los gatos, aunque no salgan.",
      source: AAHA_CATS,
    },
    {
      kind: "vaccine",
      key: "vaccine_leukemia",
      name: "Leucemia felina",
      question: "¿Le toca la vacuna contra la leucemia felina?",
      rule: "Leucemia felina",
      fromDays: 56,
      when: ({ days, has }) => (days !== null && days < 365) || has("outdoors") || has("outdoor_mates"),
      why: ({ has }) =>
        `${has("outdoors") ? "Porque sale a la calle." : has("outdoor_mates") ? "Porque convive con gatos que salen." : "Para gatos de menos de un año."} Antes suelen hacer una prueba de sangre.`,
      source: WSAVA,
    },
    {
      kind: "check",
      key: "exam",
      name: "Revisión cada 6 meses",
      question: "¿Cada cuánto conviene su revisión ahora que es mayor?",
      icon: "stethoscope",
      again: 6,
      when: ({ years }) => between(years, 11),
      why: () => "Un gato se considera mayor después de los 10 años.",
      source: CATS_BY_AGE,
    },
    {
      kind: "check",
      key: "cat_panel",
      name: "Sangre, orina, presión y tiroides",
      question: "¿Le hacemos estudios de sangre, orina, presión y tiroides?",
      icon: "microscope",
      again: 12,
      when: ({ years }) => between(years, 7),
      why: ({ years }) =>
        between(years, 11) ? "En gatos mayores se sugieren cada 6 a 12 meses." : "De los 7 a los 10 años se sugieren cada 1 o 2 años.",
      source: CATS_BY_AGE,
    },
    {
      kind: "check",
      key: "heart_ultrasound",
      name: "Ultrasonido del corazón",
      question: "¿Conviene un ultrasonido del corazón por su raza?",
      icon: "heart",
      again: 12,
      when: ({ years, breed }) => between(years, 1) && /maine coon|ragdoll/.test(breed),
      why: () => "En su raza se sugiere considerarlo de forma regular. Su veterinario dice cada cuánto.",
      source: { name: "ACVIM 2020", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7255676" },
    },
    {
      kind: "check",
      key: "kidney_gene",
      name: "Prueba genética de riñón",
      question: "¿Conviene la prueba genética de riñón?",
      icon: "microscope",
      when: ({ breed }) => /persa/.test(breed),
      why: () => "En persas y sus cruzas hay una prueba para la enfermedad de riñones con quistes.",
      source: { name: "Universidad de California en Davis", url: "https://vgl.ucdavis.edu/test/pkd1-cat" },
    },
    heartwormPrevention(CAPC),
  ],
  huron: [
    {
      kind: "vaccine",
      key: "vaccine_distemper",
      name: "Moquillo",
      question: "¿Le toca la vacuna contra el moquillo?",
      rule: "Moquillo",
      fromDays: 56,
      why: () => "Para todos los hurones. De joven lleva varias dosis y después una cada año.",
      source: FERRETS,
    },
    {
      kind: "vaccine",
      key: "vaccine_rabies",
      name: "Rabia",
      question: "¿Le toca la vacuna contra la rabia?",
      rule: "Rabia",
      fromDays: 84,
      why: () => "Para todos los hurones, cada año.",
      source: FERRETS,
    },
    heartwormPrevention(FERRET_CARE),
  ],
  // En potros depende de las vacunas de la madre: su veterinario define cuándo empezar.
  caballo: [
    { key: "vaccine_rabies", name: "Rabia", question: "¿Le toca la vacuna contra la rabia?", rule: "Rabia" },
    { key: "vaccine_tetanus", name: "Tétanos", question: "¿Le toca la vacuna contra el tétanos?", rule: "Tétanos" },
    { key: "vaccine_encephalitis", name: "Encefalitis equina y virus del Nilo", question: "¿Le toca la vacuna contra la encefalitis y el virus del Nilo?", rule: "Encefalitis equina" },
    { key: "vaccine_influenza", name: "Influenza equina", question: "¿Le toca la vacuna contra la influenza?", rule: "Influenza equina", events: true },
  ].map(
    ({ events, ...item }): VaccineItem => ({
      ...item,
      kind: "vaccine",
      fromDays: 365,
      ...(events ? { when: ({ has }: CareFacts) => has("events") } : {}),
      why: () => (events ? "Porque convive con muchos caballos." : "Para todos los caballos adultos, cada año."),
      source: HORSES,
    }),
  ),
  conejo: [
    {
      kind: "check",
      key: "exam",
      name: "Revisión anual, con dientes",
      question: "¿Cómo están sus dientes y su salud en general?",
      icon: "stethoscope",
      again: 12,
      why: () => "Se sugiere cada año, y dos veces al año cuando ya es mayor.",
      source: RABBITS,
    },
    {
      kind: "check",
      key: "spay",
      name: "Esterilización",
      question: "¿Cuándo conviene esterilizarla?",
      icon: "firstAid",
      when: ({ female, notSterilized }) => female && notSterilized,
      why: () => "En conejas previene el cáncer de útero.",
      source: MSD_RABBITS,
    },
  ],
};

/** «¿Cómo vive?», por especie. Solo se pregunta lo que cambia la lista. */
export const lifestyle: Readonly<Record<string, readonly { trait: Trait; label: string }[]>> = {
  perro: [
    { trait: "boarding", label: "Va a pensión o guardería" },
    { trait: "playmates", label: "Juega con otros perros" },
    { trait: "countryside", label: "Sale al campo o hay ratas cerca" },
  ],
  gato: [
    { trait: "outdoors", label: "Sale a la calle" },
    { trait: "outdoor_mates", label: "Convive con gatos que salen" },
  ],
  caballo: [{ trait: "events", label: "Va a eventos o convive con muchos caballos" }],
};
