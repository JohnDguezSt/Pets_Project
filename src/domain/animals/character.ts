import { fold } from "@/domain/vaccines/suggest";
import type { PetColor } from "./color";

/**
 * Qué personaje 3D le toca a cada mascota (maqueta aprobada el 28 dic 2026): la
 * raza dice el tipo y la persona, el color. Si la raza no lo dice (mestizo, sin
 * raza o una que no está aquí), se pregunta a cuál se parece. Por ahora solo hay
 * perros; las demás especies conservan la huella.
 */
export type DogLook = "paradas" | "caidas" | "rizado" | "barba" | "largo" | "husky" | "pomerania" | "chato" | "golden" | "collie" | "xolo" | "dalmata";

/** En el orden en que se ofrecen. */
export const DOG_LOOKS: readonly DogLook[] = ["paradas", "caidas", "golden", "collie", "rizado", "barba", "largo", "husky", "pomerania", "chato", "xolo", "dalmata"];

export const isDogLook = (value: unknown): value is DogLook => DOG_LOOKS.some((look) => look === value);

/** Por raza, sin acentos. Gana la primera que coincide: lo particular va antes que lo general. */
const BREEDS: readonly (readonly [DogLook, RegExp])[] = [
  ["golden", /golden retriever|\bsetter\b/],
  ["collie", /border collie|pastor (australiano|americano)/],
  ["xolo", /xoloitzcuintle|sin pelo del peru/],
  ["dalmata", /dalmata/],
  ["chato", /\bpug\b|bulldog|shar pei/],
  ["pomerania", /pomerania|\bspitz\b|samoyedo|keeshond|eurasier|esquimal americano|volpino|chow chow/],
  ["husky", /husky|malamute|\bakita\b|klee kai|groenlandia|esquimal canadiense|perro lobo|\blaika\b|pomsky|cazador de alces/],
  [
    "largo",
    /maltes|yorkshire|shih tzu|lhasa apso|afgano|silky|skye terrier|collie de pelo largo|sheltie|\(bobtail\)|briard|terrier tibetano|habanero|coton|biewer|pequines/,
  ],
  [
    "rizado",
    /poodle|caniche|doodle|bichon|(malti|cava|cocka|yorki)poo|perro de agua|lagotto|barbet|\bpuli\b|\bpumi\b|komondor|bedlington|bolonka|pelo rizado/,
  ],
  [
    "barba",
    /schnauzer|west highland|westie|airedale|cairn|escoces|border terrier|lakeland|welsh terrier|kerry blue|terrier (irlandes|checo|ruso)|(fox terrier|braco.*|vizsla|sabueso.*|pastor.*) de pelo (duro|cerdoso)|norfolk|norwich|sealyham|dandie|glen of imaal|grifon|affenpinscher|lebrel irlandes|boyero de flandes|bearded collie|spinone|otterhound/,
  ],
  [
    "paradas",
    /pastor (aleman|belga|blanco suizo|holandes)|corgi|chihuahua|shiba|basenji|kelpie|ganadero australiano|^bull terrier|pinscher|podenco|faraon|cirneco|papillon|hokkaido|\bkai\b|kishu|shikoku|jindo|canaan|vallhund|doberman|(rat|toy fox|manchester) terrier|toy ruso/,
  ],
  [
    "caidas",
    /labrador|retriever|beagle|\bboxer\b|sabueso|braco|pointer|spaniel|basset|salchicha|dachshund|hound|harrier|rottweiler|dogo|mastin|bullmastiff|gran danes|san bernardo|terranova|boyero|leonberger|weimaraner|vizsla|pitbull|staffordshire|american bully|rhodesian|galgo|whippet|collie de pelo corto|pastor (de anatolia|de asia|del caucaso|de maremma|de los pirineos)|(jack|parson) russell|cane corso|presa canario|\bfila\b|tosa inu|boerboel|kuvasz|perdiguero|montana de los pirineos/,
  ],
];

/** El tipo que dice su raza, o null si no lo dice. */
export function lookOfBreed(breed: string | null | undefined): DogLook | null {
  const text = fold(breed ?? "");
  return text ? (BREEDS.find(([, names]) => names.test(text))?.[0] ?? null) : null;
}

/** Los colores que un tipo no tiene usan el más parecido. «negroblanco» aún no tiene imagen: al llegar la de un tipo, se quita de aquí. */
const NEAREST: Partial<Record<DogLook, Partial<Record<PetColor, string>>>> = {
  paradas: { negroblanco: "negro" },
  caidas: { negroblanco: "negro" },
  rizado: { negroblanco: "negro", fuego: "negro", manchado: "blanco" },
  barba: { negroblanco: "negro", chocolate: "negro", fuego: "negro", manchado: "gris" },
  largo: { negro: "fuego", negroblanco: "fuego", chocolate: "fuego", gris: "manchado" },
  husky: { negroblanco: "negro", miel: "cobrizo", chocolate: "cobrizo", fuego: "negro", blanco: "gris", manchado: "negro" },
  pomerania: { negroblanco: "negro", miel: "naranja", chocolate: "naranja", gris: "blanco", fuego: "negro", manchado: "blanco" },
  chato: { negroblanco: "negro", miel: "leonado", chocolate: "leonado", blanco: "manchado", gris: "negro", fuego: "negro" },
  golden: { negro: "cobrizo", negroblanco: "miel", fuego: "cobrizo", chocolate: "cobrizo", gris: "blanco", manchado: "miel" },
  collie: { negro: "negroblanco", fuego: "negroblanco", manchado: "negroblanco", miel: "chocolate", blanco: "gris" },
  xolo: { gris: "negro", manchado: "negro", negroblanco: "negro", fuego: "chocolate", miel: "chocolate", blanco: "chocolate" },
  dalmata: { negro: "manchado", negroblanco: "manchado", fuego: "manchado", miel: "manchado", chocolate: "manchado", blanco: "manchado", gris: "manchado" },
};

/** Tipos cuyas imágenes vienen en camino: mientras tanto salen con las de otro tipo. */
const STAND_IN: Partial<Record<DogLook, DogLook>> = { golden: "caidas", collie: "caidas", xolo: "paradas", dalmata: "caidas" };

export type Looks = {
  /** Especie o su grupo de cuidado. */
  dog: boolean;
  breed: string | null | undefined;
  /** Lo que contestó la persona si la raza no lo dice. */
  looksLike: string | null | undefined;
  color: PetColor | null | undefined;
};

/** Su tipo: el de la raza o, si no lo dice, el que eligió la persona. */
export const lookOf = ({ dog, breed, looksLike }: Omit<Looks, "color">): DogLook | null =>
  dog ? (lookOfBreed(breed) ?? (isDogLook(looksLike) ? looksLike : null)) : null;

/** Nombre de su personaje («perro-caidas-miel»), exista ya su imagen o no; null si faltan datos. */
export function characterName(pet: Looks): string | null {
  const look = lookOf(pet);
  return look && pet.color ? nameOf(look, pet.color) : null;
}

/** El de otro tipo, para mientras no exista su imagen. */
export function standInName(pet: Looks): string | null {
  const look = lookOf(pet);
  const other = look && STAND_IN[look];
  return other && pet.color ? nameOf(other, pet.color) : null;
}

const nameOf = (look: DogLook, color: PetColor) => `perro-${look}-${NEAREST[look]?.[color] ?? color}`;
