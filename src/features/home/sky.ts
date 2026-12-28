/** Momentos del cielo de Inicio. Sus colores están en semantic.css, por `data-sky`. */
export const SKIES = ["morning", "afternoon", "night"] as const;
export type Sky = (typeof SKIES)[number];

const MORNING = 6;
const AFTERNOON = 12;
const NIGHT = 19;

export const skyAt = (hour: number): Sky => (hour < MORNING || hour >= NIGHT ? "night" : hour < AFTERNOON ? "morning" : "afternoon");

/** Cuánto falta para que el cielo cambie. */
export function untilNextSky(now: Date): number {
  const next = new Date(now);
  const hour = [MORNING, AFTERNOON, NIGHT].find((start) => start > now.getHours()) ?? 24 + MORNING;
  next.setHours(hour, 0, 0, 0);
  return next.getTime() - now.getTime();
}

/** Va al principio de la página, para pintar desde el inicio el cielo de la hora del dispositivo. */
export const skyScript = `(function(h){document.documentElement.dataset.sky=h<${MORNING}||h>=${NIGHT}?"night":h<${AFTERNOON}?"morning":"afternoon"})(new Date().getHours())`;
