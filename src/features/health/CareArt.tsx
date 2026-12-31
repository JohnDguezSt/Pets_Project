import styles from "./CareArt.module.css";

/** Cuidados que ya tienen su imagen 3D (public/iconos-3d, 320 × 320 y apoyada abajo). Los demás salen con su icono de línea. */
const drawn = ["visit", "vaccine", "treatment", "weight", "food", "diary", "document", "report"] as const;
export type CareArtKind = (typeof drawn)[number];

export const hasCareArt = (kind: string): kind is CareArtKind => (drawn as readonly string[]).includes(kind);

/** El icono 3D de un cuidado, asomado sobre su fondo de color. Quien lo usa pone el fondo. */
export function CareArt({ kind }: { kind: CareArtKind }) {
  return (
    // Ya viene en WebP y a su medida.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/iconos-3d/${kind}.webp`} alt="" width={320} height={320} fetchPriority="low" draggable={false} className={styles.image} />
  );
}

/** El icono 3D en grande, para una pantalla o sección sin nada todavía. */
export function CareSpot({ kind }: { kind: CareArtKind }) {
  return (
    <span className={styles.spot} aria-hidden="true">
      <CareArt kind={kind} />
    </span>
  );
}
