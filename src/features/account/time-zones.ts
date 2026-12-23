import type { SelectGroup } from "@/design-system/primitives";

/** Zonas que se ofrecen: primero México, con la hora que la gente reconoce; luego las más comunes para quien vive fuera. */
const groups: SelectGroup[] = [
  {
    label: "México",
    options: [
      { value: "America/Mexico_City", label: "Ciudad de México (hora del centro)" },
      { value: "America/Bahia_Banderas", label: "Bahía de Banderas (hora del centro)" },
      { value: "America/Cancun", label: "Cancún (hora del sureste)" },
      { value: "America/Chihuahua", label: "Chihuahua (hora del centro)" },
      { value: "America/Ciudad_Juarez", label: "Ciudad Juárez (hora de la frontera)" },
      { value: "America/Hermosillo", label: "Hermosillo (hora de Sonora)" },
      { value: "America/Matamoros", label: "Matamoros (hora de la frontera)" },
      { value: "America/Mazatlan", label: "Mazatlán (hora del Pacífico)" },
      { value: "America/Merida", label: "Mérida (hora del centro)" },
      { value: "America/Monterrey", label: "Monterrey (hora del centro)" },
      { value: "America/Ojinaga", label: "Ojinaga (hora de la frontera)" },
      { value: "America/Tijuana", label: "Tijuana (hora del noroeste)" },
    ],
  },
  {
    label: "Estados Unidos y Canadá",
    options: [
      { value: "America/Anchorage", label: "Anchorage" },
      { value: "America/Chicago", label: "Chicago" },
      { value: "America/Denver", label: "Denver" },
      { value: "Pacific/Honolulu", label: "Honolulu" },
      { value: "America/Los_Angeles", label: "Los Ángeles" },
      { value: "America/New_York", label: "Nueva York" },
      { value: "America/Phoenix", label: "Phoenix" },
      { value: "America/Toronto", label: "Toronto" },
      { value: "America/Vancouver", label: "Vancouver" },
    ],
  },
  {
    label: "Centroamérica y el Caribe",
    options: [
      { value: "America/Guatemala", label: "Guatemala" },
      { value: "America/Havana", label: "La Habana" },
      { value: "America/Managua", label: "Managua" },
      { value: "America/Panama", label: "Panamá" },
      { value: "America/Costa_Rica", label: "San José" },
      { value: "America/Puerto_Rico", label: "San Juan" },
      { value: "America/El_Salvador", label: "San Salvador" },
      { value: "America/Santo_Domingo", label: "Santo Domingo" },
      { value: "America/Tegucigalpa", label: "Tegucigalpa" },
    ],
  },
  {
    label: "Sudamérica",
    options: [
      { value: "America/Asuncion", label: "Asunción" },
      { value: "America/Bogota", label: "Bogotá" },
      { value: "America/Argentina/Buenos_Aires", label: "Buenos Aires" },
      { value: "America/Caracas", label: "Caracas" },
      { value: "America/Guayaquil", label: "Guayaquil" },
      { value: "America/La_Paz", label: "La Paz" },
      { value: "America/Lima", label: "Lima" },
      { value: "America/Montevideo", label: "Montevideo" },
      { value: "America/Santiago", label: "Santiago" },
      { value: "America/Sao_Paulo", label: "São Paulo" },
    ],
  },
  {
    label: "Europa",
    options: [
      { value: "Europe/Berlin", label: "Berlín" },
      { value: "Atlantic/Canary", label: "Islas Canarias" },
      { value: "Europe/London", label: "Londres" },
      { value: "Europe/Madrid", label: "Madrid" },
      { value: "Europe/Paris", label: "París" },
      { value: "Europe/Rome", label: "Roma" },
    ],
  },
];

const offered = new Set(groups.flatMap((group) => group.options.map((option) => option.value)));

/** Lista para el campo; si la zona guardada (la del navegador al crear la cuenta) no está, va primero. */
export function timeZoneOptions(current: string): SelectGroup[] {
  if (offered.has(current)) return groups;
  const city = current.split("/").at(-1)!.replaceAll("_", " ");
  return [{ label: "Tu zona actual", options: [{ value: current, label: city }] }, ...groups];
}

export const isOfferedTimeZone = (zone: string) => offered.has(zone);
