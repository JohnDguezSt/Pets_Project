/** Cómo estuvo, en el orden en que se ofrece. Lo que se ve está en i18n; nunca es un diagnóstico. */
export const MOODS = ["usual", "lively", "low", "off"] as const;
export type Mood = (typeof MOODS)[number];

/** Lo que se le pudo notar. La base guarda estas claves; la lista crece sin tocarla. */
export const SIGNS = [
  "eats_less",
  "vomits",
  "scratches",
  "limps",
  "soft_stool",
  "hides",
  "outside_tray",
  "sneezes",
  "sings_less",
  "ruffled",
  "swims_little",
  "spots",
  "moves_little",
  "sheds_badly",
] as const;
export type Sign = (typeof SIGNS)[number];
export const isSign = (value: unknown): value is Sign => SIGNS.some((sign) => sign === value);

const fur: readonly Sign[] = ["eats_less", "soft_stool", "scratches", "sneezes", "hides"];
const hoofed: readonly Sign[] = ["eats_less", "limps", "soft_stool", "scratches"];
/** Por grupo de cuidado: a un pez no se le pregunta si cojea. */
const byGroup: Record<string, readonly Sign[]> = {
  perros: ["eats_less", "vomits", "scratches", "limps", "soft_stool"],
  gatos: ["eats_less", "vomits", "hides", "outside_tray", "scratches", "limps"],
  pequenos_mamiferos: fur,
  aves: ["eats_less", "sings_less", "ruffled", "sneezes", "soft_stool"],
  reptiles: ["eats_less", "moves_little", "sheds_badly", "soft_stool"],
  anfibios: ["eats_less", "moves_little", "spots"],
  peces: ["eats_less", "swims_little", "spots", "hides"],
  equinos: hoofed,
  granja: hoofed,
};
export const signsFor = (careGroup: string): readonly Sign[] => byGroup[careGroup] ?? ["eats_less", "moves_little", "hides"];

export const NOTE_MAX = 2000;
