import { type FoodKind, kindsFor } from "@/domain/feeding/feeding";
import { getMessages } from "@/i18n";

const t = getMessages().feeding;

/** Perros y gatos comen croquetas; los demás, pellets, semillas o fresco. */
const usual = (careGroup: string) => kindsFor(careGroup).includes("wet");

export const foodKind = (kind: FoodKind, careGroup: string): string => (usual(careGroup) ? t.kinds : t.otherKinds)[kind];
/** Qué entra en ese tipo; vacío si su nombre ya lo dice. */
export const foodHint = (kind: FoodKind, careGroup: string): string => (usual(careGroup) ? t.hints[kind] : "");
/** «Croquetas con húmedo»; una sigla se queda como es. */
export const foodKinds = (kinds: readonly FoodKind[], careGroup: string): string =>
  kinds
    .map((kind) => foodKind(kind, careGroup))
    .map((name, index) => (index === 0 || name === name.toUpperCase() ? name : name.toLocaleLowerCase("es-MX")))
    .join(t.and);
export const foodExample = (kinds: readonly FoodKind[], careGroup: string): string =>
  !usual(careGroup) ? t.otherPlaceholder[kinds[0]!] : kinds.length > 1 ? t.mixedPlaceholder : t.foodPlaceholder[kinds[0]!];
