/** Qué come: el tipo lo reconoce el dibujo del plato; el nombre lo escribe la persona. */
export const FOOD_KINDS = ["kibble", "wet", "homemade", "raw", "other"] as const;
export type FoodKind = (typeof FOOD_KINDS)[number];

export const FOOD_MAX = 120;
export const PORTION_MAX = 80;
export const AVOID_MAX = 60;
export const AVOID_ITEMS = 20;
export const REASON_MAX = 200;

/** Los que se ofrecen: a un conejo o a un ave no se le pregunta por latas. */
export const kindsFor = (careGroup: string): readonly FoodKind[] =>
  careGroup === "perros" || careGroup === "gatos" ? ["kibble", "wet", "homemade", "raw"] : ["kibble", "homemade", "other"];

/** Las comidas del día, cada una con sus horas: así quedan siempre en orden y ninguna se repite. */
export const MEALS = ["morning", "afternoon", "night"] as const;
export type Meal = (typeof MEALS)[number];
export const MEAL_HOURS: Record<Meal, { first: number; last: number; usual: string }> = {
  morning: { first: 4, last: 11, usual: "08:00" },
  afternoon: { first: 12, last: 16, usual: "14:00" },
  night: { first: 17, last: 27, usual: "19:00" },
};

const hourOf = (time: string) => {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  // De madrugada todavía es la noche de ayer.
  return (hours < MEAL_HOURS.morning.first ? hours + 24 : hours) + minutes / 60;
};

export const mealOf = (time: string): Meal => MEALS.find((meal) => hourOf(time) < MEAL_HOURS[meal].last + 1) ?? "night";

/** De cuarto en cuarto de hora, las que le tocan a esa comida. */
export const timesOf = (meal: Meal): string[] =>
  Array.from({ length: (MEAL_HOURS[meal].last - MEAL_HOURS[meal].first + 1) * 4 }, (_, n) => {
    const hour = (MEAL_HOURS[meal].first + Math.floor(n / 4)) % 24;
    return `${String(hour).padStart(2, "0")}:${String((n % 4) * 15).padStart(2, "0")}`;
  });

/** En el orden del día, con la madrugada al final. */
export const byMeal = (a: string, b: string) => hourOf(a) - hourOf(b);

const DAWN = 5;
const LATE = 23;
/** Lugar de una hora en el arco del día: 180° es su orilla izquierda y 0°, la derecha. */
export const angleOf = (time: string, margin = 14) =>
  Math.min(180 - margin, Math.max(margin, 180 * (1 - (hourOf(time) - DAWN) / (LATE - DAWN))));

const APART = 35;
/** Los lugares de varias horas en el arco, sin encimarse. */
export function mealAngles(times: readonly string[]): number[] {
  const angles = times.map((time) => angleOf(time));
  for (let n = 1; n < angles.length; n++) angles[n] = Math.min(angles[n]!, angles[n - 1]! - APART);
  // Si la última se salió, se recorren hacia la izquierda.
  for (let n = angles.length - 1; n >= 0; n--) angles[n] = Math.max(angles[n]!, 14 + APART * (angles.length - 1 - n));
  return angles;
}

const NOT_FOOD =
  /pulga|garrapata|piquete|picadura|abeja|avispa|mosquito|insecto|[a-z]cilina|antibi[óo]tico|anestesi|vacuna|medic|analg[ée]sic|inflamatori|polen|pasto|c[ée]sped|polvo|[áa]caro|moho|humo|perfume|champ[úu]|shampoo|l[áa]tex|pl[áa]stico|detergente|jab[óo]n/i;
/** De sus alergias, las que pueden ir en un plato. */
export const isFoodAllergy = (name: string) => !NOT_FOOD.test(name);
