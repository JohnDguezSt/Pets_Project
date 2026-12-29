/** Escenas fijas del cielo, para el catálogo y los encabezados que no cambian con la hora. */
export const SKIES = ["morning", "afternoon", "night"] as const;
export type Sky = (typeof SKIES)[number];

/** Lo que cambia con la hora: variables de <html> que leen semantic.css y HomeSky.module.css. */
export type SkyState = { name: Sky; vars: Record<`--${string}`, string> };

/**
 * El cielo de un momento (maqueta aprobada el 29 dic 2026): el sol a su hora y la
 * luna toda la noche, del ocaso al amanecer, con su fase real. Sale solo de la fecha
 * y la zona horaria del dispositivo, sin red ni ubicación.
 *
 * Va completa al principio de la página (`skyScript`): NO puede usar nada de fuera
 * de la función.
 */
export function skyAt(now: Date, zone = Intl.DateTimeFormat().resolvedOptions().timeZone): SkyState {
  const MINUTE = 60_000;
  const DAY = 86_400_000;
  const sin = (degrees: number) => Math.sin((degrees * Math.PI) / 180);
  const cos = (degrees: number) => Math.cos((degrees * Math.PI) / 180);
  /** De 0 a 1 entre dos valores, sin esquinas. */
  const ease = (from: number, to: number, value: number) => {
    const part = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return part * part * (3 - 2 * part);
  };

  // Latitud y longitud de la ciudad que da nombre a cada zona de México. En otra zona: el
  // meridiano de su hora y una latitud intermedia, con más margen de error.
  const places: Record<string, readonly [number, number]> = {
    Mazatlan: [23.2, -106.4],
    Hermosillo: [29.1, -111],
    Tijuana: [32.5, -117],
    Mexico_City: [19.4, -99.1],
    Monterrey: [25.7, -100.3],
    Merida: [21, -89.6],
    Cancun: [21.2, -86.8],
    Chihuahua: [28.6, -106.1],
    Ciudad_Juarez: [31.7, -106.5],
    Ojinaga: [29.6, -104.4],
    Matamoros: [25.9, -97.5],
    Bahia_Banderas: [20.8, -105.2],
  };
  const [latitude, longitude] = places[zone.split("/").pop() ?? ""] ?? [20, -now.getTimezoneOffset() / 4];

  /** Salida, mediodía solar y puesta del día que está a `days` de hoy (±2 min). */
  const sunOf = (days: number) => {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    const dayOfYear = Math.round((Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()) - Date.UTC(start.getFullYear(), 0, 0)) / DAY);
    const b = (360 / 365) * (dayOfYear - 81);
    const equationOfTime = 9.87 * sin(2 * b) - 7.53 * cos(b) - 1.5 * sin(b);
    const declination = 23.44 * sin((360 / 365) * (dayOfYear - 80.5));
    const half = (sin(-0.83) - sin(latitude) * sin(declination)) / (cos(latitude) * cos(declination));
    const halfDay = (Math.acos(Math.min(1, Math.max(-1, half))) * 180 * 4) / Math.PI;
    const noon = start.getTime() + (720 - 4 * longitude - equationOfTime - start.getTimezoneOffset()) * MINUTE;
    return { rise: noon - halfDay * MINUTE, noon, set: noon + halfDay * MINUTE };
  };

  const time = now.getTime();
  const sun = sunOf(0);
  const beforeNoon = time < sun.noon;
  const sinceRise = (time - sun.rise) / MINUTE;
  const sinceSet = (time - sun.set) / MINUTE;

  const night = 1 - ease(-75, 30, Math.min(sinceRise, -sinceSet));
  const morning = 1 - ease(-150, 150, (time - sun.noon) / MINUTE);
  // El toque de color: completo al ponerse el sol y la mitad al salir.
  const dusk = Math.max(ease(-95, -5, sinceSet) * (1 - ease(10, 65, sinceSet)), 0.5 * ease(-50, 0, sinceRise) * (1 - ease(10, 80, sinceRise)));
  const birds = ease(-200, -150, sinceSet) * (1 - ease(-5, 20, sinceSet));

  /** Parte del recorrido y altura: sube pronto, cruza por arriba y baja. Negativa = detrás de la colina. */
  const path = (from: number, to: number) => {
    const along = Math.min(1.1, Math.max(-0.1, (time - from) / (to - from)));
    const arc = Math.sin(Math.PI * along);
    return { along, height: Math.min(3 * arc, Math.sqrt(Math.max(0, arc))) };
  };
  const sunPath = path(sun.rise, sun.set);
  const moonPath = beforeNoon ? path(sunOf(-1).set, sun.rise) : path(sun.set, sunOf(1).rise);

  // Ángulo entre la luna y el sol (Meeus, primeros términos): 0 nueva, 90 cuarto creciente, 180 llena.
  const centuries = (time / DAY + 2440587.5 - 2451545) / 36525;
  const d = 297.8502 + 445267.1115 * centuries;
  const m = 357.5291 + 35999.0503 * centuries;
  const l = 134.9634 + 477198.8676 * centuries;
  const angle = d + 6.289 * sin(l) - 2.1 * sin(m) + 1.274 * sin(2 * d - l) + 0.658 * sin(2 * d) + 0.214 * sin(2 * l) + 0.11 * sin(d);
  const bulge = cos(angle);

  const n = (value: number) => String(Math.round(value * 10_000) / 10_000);
  return {
    name: night >= 0.5 ? "night" : beforeNoon ? "morning" : "afternoon",
    vars: {
      "--sky-night": n(night),
      "--sky-morning": n(morning),
      "--sky-dusk": n(dusk),
      "--sky-birds": n(birds),
      "--sun-along": n(sunPath.along),
      "--sun-height": n(sunPath.height),
      "--moon-along": n(moonPath.along),
      "--moon-height": n(moonPath.height),
      // Creciente, la luz a la derecha; menguante, a la izquierda.
      "--moon-side": sin(angle) >= 0 ? "1" : "-1",
      "--moon-lit": n((1 - bulge) / 2),
      "--moon-bulge": n(Math.abs(bulge)),
      "--moon-bulge-light": bulge < 0 ? "1" : "0",
      "--display-stars": night > 0 ? "block" : "none",
      "--display-birds": birds > 0 ? "block" : "none",
    },
  };
}

/** Pinta el cielo de un momento en toda la página. */
export function applySky(state: SkyState, root = document.documentElement) {
  root.dataset.sky = state.name;
  for (const [name, value] of Object.entries(state.vars)) root.style.setProperty(name, value);
}

/** Va al principio de la página, para pintar desde el inicio el cielo de la hora del dispositivo. */
export const skyScript = `(${applySky.toString()})((${skyAt.toString()})(new Date()),document.documentElement);`;
