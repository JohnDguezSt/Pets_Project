import { type FoodKind, kindsFor } from "@/domain/feeding/feeding";
import { getMessages } from "@/i18n";

const t = getMessages().feeding;

/** Perros y gatos comen croquetas; los demás, pellets, semillas o fresco. */
const usual = (careGroup: string) => kindsFor(careGroup).includes("wet");

export const foodKind = (kind: FoodKind, careGroup: string): string => (usual(careGroup) ? t.kinds : t.otherKinds)[kind];
export const foodExample = (kind: FoodKind, careGroup: string): string => (usual(careGroup) ? t.foodPlaceholder : t.otherPlaceholder)[kind];
