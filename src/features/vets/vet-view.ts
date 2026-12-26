import type { Veterinarian } from "@/server/veterinarians";

/** Lo que se necesita de cada mascota para elegirla. */
export type VetPet = { id: string; name: string; photoUrl: string | null };

export const vetPets = (animals: readonly VetPet[]): VetPet[] => animals.map(({ id, name, photoUrl }) => ({ id, name, photoUrl }));

export const vetIcon = (vet: Pick<Veterinarian, "emergencies">) => (vet.emergencies ? "hospital" : "stethoscope");

/** Para marcar: sin espacios ni extensión («667 000 0000 ext. 5» → «6670000000»). */
export const telHref = (phone: string) => `tel:${phone.split(/[a-z]/i)[0]!.replace(/[^\d+*#]/g, "")}`;

export const mapHref = (vet: Pick<Veterinarian, "name" | "clinic" | "address">) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([vet.clinic ?? vet.name, vet.address].filter(Boolean).join(", "))}`;
