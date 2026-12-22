import type { IconName } from "@/design-system/icons";

/** Icono de la especie según su grupo de cuidado; huella para el resto. */
export function speciesIcon(careGroup: string): IconName {
  switch (careGroup) {
    case "perros":
      return "dog";
    case "gatos":
      return "cat";
    case "pequenos_mamiferos":
      return "rabbit";
    case "aves":
      return "bird";
    case "reptiles":
      return "turtle";
    case "peces":
      return "fish";
    default:
      return "pawPrint";
  }
}

/**
 * Color de fondo para una mascota sin foto (1–6), estable para el mismo
 * animal: se deriva de su identificador.
 */
export function placeholderTone(id: string): number {
  let sum = 0;
  for (const char of id) sum = (sum + char.charCodeAt(0)) % 6;
  return sum + 1;
}

/** Inicial del nombre para el fondo sin foto. */
export function initialOf(name: string): string {
  return (Array.from(name.trim())[0] ?? "·").toLocaleUpperCase("es-MX");
}

/** Icono de los botones rápidos de especie, por slug del catálogo. */
const quickPickIcons: Record<string, IconName> = {
  perro: "dog",
  gato: "cat",
  conejo: "rabbit",
  ave: "bird",
  reptil: "turtle",
  pez: "fish",
};

export function quickPickIcon(slug: string): IconName | undefined {
  return quickPickIcons[slug];
}

/** «Gato», o «Gato, especie por confirmar» si la persona no estaba segura. */
export function speciesLabel(animal: { speciesName: string; speciesUncertain: boolean }, uncertain: string): string {
  return animal.speciesUncertain ? `${animal.speciesName}, ${uncertain}` : animal.speciesName;
}
