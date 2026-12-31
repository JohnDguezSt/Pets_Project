import { fold } from "@/domain/vaccines/suggest";
import type { PetColor } from "./color";
import { type Family, familyOf, lookOfSpecies } from "./family";

/**
 * Qué personaje 3D le toca a cada mascota (maqueta aprobada el 28 dic 2026): la
 * especie o la raza dicen el tipo y la persona, el color. Si no lo dicen
 * (mestizo, sin raza o una que no está aquí), se pregunta a cuál se parece. Las
 * especies sin personajes conservan la huella.
 *
 * Los tipos de cada familia, en el orden en que se ofrecen.
 */
export const LOOKS = {
  perro: ["paradas", "caidas", "golden", "collie", "rizado", "barba", "largo", "husky", "pomerania", "chato", "xolo", "dalmata"],
  gato: ["corto", "largo", "robusto"],
  conejo: ["paradas", "caidas", "melena"],
  ave: ["curvo", "corto", "corral"],
  reptil: ["tortuga", "lagarto", "serpiente"],
  pez: ["redondo", "aletas", "alargado"],
  otro: ["hamster", "cuyo", "huron"],
} as const satisfies Record<Family, readonly string[]>;

export type Look = (typeof LOOKS)[Family][number];

/** Si ese tipo existe en la familia de esa especie. */
export function isLook(speciesSlug: string, value: unknown): value is Look {
  const family = familyOf(speciesSlug);
  return family !== null && LOOKS[family].some((look) => look === value);
}

const every: readonly string[] = Object.values(LOOKS).flat();

/** Si es de alguna familia. Al usarlo se vuelve a mirar que sea de la suya. */
export const isAnyLook = (value: unknown): value is Look => typeof value === "string" && every.includes(value);

/** Por raza o variedad, sin acentos. Gana la primera que coincide: lo particular va antes que lo general. */
const BREEDS: Record<Family, readonly (readonly [Look, RegExp])[]> = {
  perro: [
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
  ],
  gato: [
    [
      "largo",
      /pelo largo|longhair|angora|balines|bosque de noruega|highlander|himalayo|javanes|maine coon|minuet|nebelung|neva masquerade|persa|ragamuffin|ragdoll|sagrado de birmania|siberiano|somali|tiffanie|van turco|york chocolate/,
    ],
    ["robusto", /british|britanico|exotico|scottish|chartreux|selkirk|munchkin|\bmanx\b/],
    [
      "corto",
      /pelo corto|shorthair|abisinio|american (bobtail|curl|wirehair)|asiatico|australian mist|azul ruso|bambino|bengali|mekong|bobtail japones|bombay|burm|chausie|chipriota|\brex\b|donskoy|dragon li|egeo|habana|kanaani|khao manee|korat|levkoy|lykoi|\bmau\b|ocicat|peterbald|savannah|serengeti|siames|singapura|snowshoe|sokoke|sphynx|tailandes|tonkines|toybob|toyger/,
    ],
  ],
  conejo: [
    ["caidas", /belier|\blop\b/],
    ["melena", /cabeza de leon|angora|jersey wooly/],
    [
      "paradas",
      /americano|argente|arlequin|beveren|hotot|florida|holicer|petite|californiano|canela|champagne|chinchilla|creme|frosty|enano|gigante|habana|himalayo|holandes|liebre|\blila\b|\bmarta\b|\brex\b|saten|moteado|negro y fuego|nueva zelanda|palomino|papillon|plateado|polaco|renano|thrianta/,
    ],
  ],
  ave: [
    ["corral", /\bgall(ina|o)|codorniz|\bpoll(o|ito)\b|guajolote/],
    ["curvo", /perico|periquito|\bloro\b|cotorr|agapornis|inseparable|ninfa|cacatua|guacamay|papagayo|\byaco\b|\blori\b/],
    ["corto", /canario|diamante|gorrion|pinzon|jilguero|mandarin|paloma|tortola/],
  ],
  reptil: [
    ["tortuga", /tortuga|galapago|morrocoy/],
    ["serpiente", /serpiente|piton|\bboa\b|culebra|fals[oa] coral|maicera/],
    ["lagarto", /lagart|geck?o|iguana|dragon|camaleon|varano|monitor|anolis|basilisco|escinco|\btegu\b/],
  ],
  pez: [
    ["aletas", /\bbett?a\b|gupp(y|i)|cola de velo/],
    ["redondo", /dorado|goldfish|telescopio|oranda|\bkoi\b|carpa/],
    ["alargado", /payaso|tetra|\bneon\b|cebra|danio|\bmolly\b|\bplaty\b|espada|barbo/],
  ],
  otro: [],
};

/** El tipo que dicen su especie o su raza, o null si no lo dicen. */
export function lookOfBreed(speciesSlug: string, breed: string | null | undefined): Look | null {
  const bySpecies = lookOfSpecies(speciesSlug);
  if (isLook(speciesSlug, bySpecies)) return bySpecies;
  const family = familyOf(speciesSlug);
  const text = fold(breed ?? "");
  return family && text ? (BREEDS[family].find(([, names]) => names.test(text))?.[0] ?? null) : null;
}

/** Los colores que un tipo no tiene usan el más parecido. */
const NEAREST: Record<Family, Partial<Record<Look, Partial<Record<PetColor, string>>>>> = {
  perro: {
    rizado: { fuego: "negro", manchado: "blanco" },
    barba: { negroblanco: "negro", chocolate: "negro", fuego: "negro", manchado: "gris" },
    largo: { negro: "negroblanco", chocolate: "fuego", gris: "manchado" },
    husky: { negroblanco: "negro", miel: "cobrizo", chocolate: "cobrizo", fuego: "negro", blanco: "gris", manchado: "negro" },
    pomerania: { negroblanco: "negro", miel: "naranja", chocolate: "naranja", gris: "blanco", fuego: "negro", manchado: "blanco" },
    chato: { miel: "leonado", chocolate: "leonado", blanco: "manchado", gris: "negro", fuego: "negro" },
    golden: { negro: "cobrizo", negroblanco: "miel", fuego: "cobrizo", chocolate: "cobrizo", gris: "blanco", manchado: "miel" },
    collie: { negro: "negroblanco", fuego: "negroblanco", manchado: "negroblanco", miel: "chocolate", blanco: "gris" },
    xolo: { gris: "negro", manchado: "negro", negroblanco: "negro", fuego: "chocolate", miel: "chocolate", blanco: "chocolate" },
    dalmata: { negro: "manchado", negroblanco: "manchado", fuego: "manchado", miel: "manchado", chocolate: "manchado", blanco: "manchado", gris: "manchado" },
  },
  gato: {},
  conejo: {
    paradas: { miel: "silvestre", chocolate: "silvestre", negro: "gris", manchado: "blanco" },
    caidas: { miel: "silvestre", chocolate: "silvestre", negro: "gris", manchado: "blanco" },
    melena: { miel: "silvestre", chocolate: "silvestre", negro: "gris", manchado: "blanco" },
  },
  ave: {
    curvo: { amarillo: "verde", blanco: "gris", negro: "gris", cafe: "gris", manchado: "gris", naranja: "verde", rojo: "verde" },
    corto: { naranja: "amarillo", verde: "amarillo", rojo: "cafe", negro: "cafe", manchado: "cafe", gris: "blanco", azul: "blanco" },
    corral: { amarillo: "cafe", naranja: "cafe", rojo: "cafe", manchado: "blanco", gris: "blanco", verde: "negro", azul: "negro" },
  },
  reptil: {
    tortuga: { amarillo: "arena", blanco: "arena", gris: "cafe", negro: "cafe", naranja: "cafe", rojo: "cafe", manchado: "cafe", azul: "verde" },
    lagarto: { cafe: "arena", blanco: "arena", gris: "arena", manchado: "amarillo", naranja: "amarillo", rojo: "amarillo", negro: "verde", azul: "verde" },
    serpiente: { cafe: "arena", amarillo: "arena", blanco: "arena", manchado: "arena", naranja: "coral", rojo: "coral", negro: "gris", verde: "gris", azul: "gris" },
  },
  pez: {
    redondo: { naranjablanco: "payaso", manchado: "payaso", rojo: "naranja", amarillo: "naranja", cafe: "naranja", negro: "naranja", gris: "blanco", azul: "blanco", verde: "blanco", violeta: "blanco" },
    aletas: { naranja: "rojo", naranjablanco: "rojo", amarillo: "rojo", cafe: "rojo", manchado: "rojo", negro: "azul", gris: "azul", verde: "azul", blanco: "violeta" },
    alargado: { naranjablanco: "payaso", manchado: "payaso", rojo: "naranja", amarillo: "naranja", cafe: "naranja", gris: "plata", azul: "plata", blanco: "plata", negro: "plata", verde: "plata", violeta: "plata" },
  },
  otro: {
    hamster: { cafe: "miel", naranja: "miel", amarillo: "miel", rojo: "miel", manchado: "miel", negro: "gris", azul: "gris", verde: "gris" },
    cuyo: { blanco: "miel", naranja: "miel", amarillo: "miel", rojo: "cafe", manchado: "cafe", negro: "gris", azul: "gris", verde: "gris" },
    huron: { miel: "sable", naranja: "sable", amarillo: "sable", manchado: "sable", gris: "sable", negro: "cafe", rojo: "cafe", azul: "sable", verde: "sable" },
  },
};

/** Tipos con alguna imagen en camino: ese color sale mientras con el de otro tipo. */
const STAND_IN: Partial<Record<Family, Partial<Record<Look, Look>>>> = { gato: { largo: "corto" } };

export type Looks = {
  /** Identificador de la especie en el catálogo (`taxa.slug`). */
  species: string;
  breed: string | null | undefined;
  /** Lo que contestó la persona si la raza no lo dice. */
  looksLike: string | null | undefined;
  color: PetColor | null | undefined;
};

/** Su tipo: el de la especie o la raza o, si no lo dicen, el que eligió la persona. */
export const lookOf = ({ species, breed, looksLike }: Omit<Looks, "color">): Look | null =>
  lookOfBreed(species, breed) ?? (isLook(species, looksLike) ? looksLike : null);

/** Nombre de su personaje («perro-caidas-miel»), exista ya su imagen o no; null si faltan datos. */
export function characterName(pet: Looks): string | null {
  const family = familyOf(pet.species);
  const look = lookOf(pet);
  return family && look && pet.color ? nameOf(family, look, pet.color) : null;
}

/** El de otro tipo, para mientras no exista su imagen. */
export function standInName(pet: Looks): string | null {
  const family = familyOf(pet.species);
  const look = lookOf(pet);
  const other = family && look && STAND_IN[family]?.[look];
  return other && pet.color ? nameOf(family, other, pet.color) : null;
}

const nameOf = (family: Family, look: Look, color: PetColor) => `${family}-${look}-${NEAREST[family][look]?.[color] ?? color}`;
