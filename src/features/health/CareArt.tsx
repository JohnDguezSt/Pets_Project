import styles from "./CareArt.module.css";

/** Cuidados que ya tienen su imagen 3D (public/iconos-3d, 320 × 320 y apoyada abajo). Los demás salen con su icono de línea. */
const drawn = ["visit", "vaccine", "parasite", "treatment", "weight", "food", "diary", "document", "report"] as const;
export type CareArtKind = (typeof drawn)[number];

/** Lo demás que tiene imagen: rutinas, altar, momentos, correo y contraseñas. */
export type ThingArtKind =
  | "leash"
  | "bathtub"
  | "brush"
  | "clippers"
  | "toothbrush"
  | "litter"
  | "ball"
  | "bone"
  | "yarn"
  | "mouse"
  | "rope"
  | "cake"
  | "candle"
  | "house"
  | "envelope"
  | "key"
  | "lock";
export type ArtKind = CareArtKind | ThingArtKind;

export const artSrc = (kind: ArtKind) => `/iconos-3d/${kind}.webp`;

export const hasCareArt = (kind: string): kind is CareArtKind => (drawn as readonly string[]).includes(kind);

/** Un icono 3D, asomado sobre su fondo de color. Quien lo usa pone el fondo. */
export function CareArt({ kind }: { kind: ArtKind }) {
  return (
    // Ya viene en WebP y a su medida.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={artSrc(kind)} alt="" width={320} height={320} fetchPriority="low" draggable={false} className={styles.image} />
  );
}

/** El icono 3D en grande, para una sección sin nada todavía o una opción. */
export function CareSpot({ kind }: { kind: ArtKind }) {
  return (
    <span className={styles.spot} aria-hidden="true">
      <CareArt kind={kind} />
    </span>
  );
}
