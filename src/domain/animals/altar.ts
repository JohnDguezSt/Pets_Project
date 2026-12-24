/** Adornos del altar (maqueta aprobada). Las claves son las que acepta la base (animal_altars). */
export const CANDLES = [0, 1, 2, 4] as const;
export const FLOWERS = ["cempasuchil", "margarita", "girasol", "violeta"] as const;
export const TOYS = ["pelota", "hueso", "estambre", "raton", "cuerda"] as const;
export const DETAILS = ["papel_picado", "plato", "collar"] as const;
export const MAX_TOYS = 3;

export type Candles = (typeof CANDLES)[number];
export type Flower = (typeof FLOWERS)[number];
export type Toy = (typeof TOYS)[number];
export type Detail = (typeof DETAILS)[number];

export type AltarDesign = {
  candles: Candles;
  flowers: Flower | null;
  /** En el orden en que se eligieron. */
  toys: Toy[];
  details: Detail[];
};

/** Los juguetes, primero los que van más con su especie. */
export function toysFor(careGroup: string): readonly Toy[] {
  if (careGroup === "gatos") return ["estambre", "raton", "pelota", "cuerda", "hueso"];
  return TOYS;
}

/** Con qué se abre un altar nuevo: algo ya puesto, para no empezar de cero. */
export function firstAltar(careGroup: string): AltarDesign {
  const own = careGroup === "perros" || careGroup === "gatos" ? toysFor(careGroup).slice(0, 2) : [];
  return { candles: 2, flowers: "cempasuchil", toys: [...own], details: ["papel_picado"] };
}

/** Las velas duran encendidas un día. */
const LIT_MS = 24 * 60 * 60 * 1000;
export const candlesLit = (litAt: string | null, now: Date) =>
  litAt !== null && now.getTime() - new Date(litAt).getTime() < LIT_MS;

/** Lee lo que llega de fuera (la base o el formulario); null si algo no es de la lista. */
export function parseAltar(value: { candles: unknown; flowers: unknown; toys: unknown; details: unknown }): AltarDesign | null {
  const candles = CANDLES.find((option) => option === value.candles);
  const flowers = value.flowers === null ? null : FLOWERS.find((option) => option === value.flowers);
  const pick = <T extends string>(options: readonly T[], items: unknown): T[] | null => {
    if (!Array.isArray(items)) return null;
    const known = items.flatMap((item) => options.find((option) => option === item) ?? []);
    return known.length === items.length ? [...new Set(known)] : null;
  };
  const toys = pick(TOYS, value.toys);
  const details = pick(DETAILS, value.details);
  if (candles === undefined || flowers === undefined || !toys || toys.length > MAX_TOYS || !details) return null;
  return { candles, flowers, toys, details };
}
