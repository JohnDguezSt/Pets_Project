import type { VaccinePart } from "./schedule";
import { fold, listParts } from "./suggest";

/**
 * Para qué sirve cada vacuna, en una frase para quien no conoce el nombre. Solo
 * dice contra qué protege; no es un diagnóstico ni una recomendación. Una vacuna
 * que no está aquí sale nada más con su etiqueta, «Vacuna».
 *
 * [PENDIENTE] Que las revise un veterinario, junto con `schedule.ts`.
 *
 * Fuentes, consultadas el 28 dic 2026:
 * - Rabia, panleucopenia, rinotraqueítis, calicivirus y leucemia: Cornell Feline Health Center,
 *   «Feline Vaccines: Benefits and Risks» y «Feline Panleukopenia Virus».
 * - Moquillo (también en hurones) y parvovirus: Cornell, Riney Canine Health Center.
 * - Tos de las perreras: AVMA, «Canine infectious respiratory disease complex».
 * - Leptospirosis y tétanos: Manual Veterinario MSD, para dueños.
 * - Encefalitis, virus del Nilo e influenza equina: Oklahoma State University Extension, «Horse Vaccines».
 */
type Purpose = {
  /** Cómo se reconoce lo escrito, sin acentos y en minúsculas. */
  match: RegExp;
  text: string;
  /** Combinada: si se sabe qué incluye, eso dice más. */
  combined?: boolean;
};

const RABIES: Purpose = { match: /rabi/, text: "Protege contra un virus que se contagia por mordidas, también a las personas." };
const DISTEMPER: Purpose = {
  match: /moquillo|distemper/,
  text: "Protege contra un virus que se contagia por el aire y afecta la respiración, el estómago y los nervios.",
};

/** Por especie (`taxa.slug`); gana la primera que coincide. */
const purposes: Readonly<Record<string, readonly Purpose[]>> = {
  perro: [
    {
      match: /mult|triple|cuadruple|quintuple|sextuple|septuple|octuple|puppy|dhpp|dhlpp|da2pp|dapp|moquillo.*parvo|parvo.*moquillo/,
      text: "Protege contra varias enfermedades contagiosas a la vez, como moquillo y parvovirus.",
      combined: true,
    },
    RABIES,
    DISTEMPER,
    { match: /parvo/, text: "Protege contra un virus muy contagioso que causa vómito y diarrea fuertes." },
    { match: /bordet|perreras/, text: "Protege contra una tos que se contagia fácil entre perros que conviven." },
    { match: /lepto/, text: "Protege contra una bacteria que se contagia por agua u orina y puede dañar los riñones y el hígado." },
  ],
  gato: [
    {
      match: /mult|triple|cuadruple|quintuple/,
      text: "Protege contra varios virus contagiosos a la vez, que afectan la respiración y el estómago.",
      combined: true,
    },
    RABIES,
    { match: /leucemia|felv/, text: "Protege contra un virus que se contagia entre gatos, por ejemplo por la saliva, y baja sus defensas." },
    { match: /panleuco/, text: "Protege contra un virus muy contagioso que causa vómito y diarrea fuertes." },
    { match: /rinotraq|calici/, text: "Protege contra virus que afectan la nariz y la respiración de los gatos." },
  ],
  huron: [RABIES, DISTEMPER],
  caballo: [
    RABIES,
    { match: /tetan/, text: "Protege contra una bacteria que entra por las heridas y pone rígidos los músculos." },
    { match: /encefal|nilo/, text: "Protege contra virus que transmiten los mosquitos y afectan el sistema nervioso." },
    { match: /influenza/, text: "Protege contra una gripa que se contagia fácil entre caballos." },
  ],
};

/** La frase de esa vacuna, o null si no la conocemos. */
export function vaccinePurpose(species: string, name: string, parts?: readonly VaccinePart[] | null): string | null {
  const text = fold(name);
  const found = purposes[species]?.find(({ match }) => match.test(text));
  if (!found) return null;
  return found.combined && parts && parts.length > 1 ? `Protege contra varias enfermedades a la vez: ${listParts(parts).toLocaleLowerCase("es-MX")}.` : found.text;
}
