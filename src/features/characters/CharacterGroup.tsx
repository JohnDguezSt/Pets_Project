import type { CSSProperties } from "react";
import { type ArtKind, artSrc } from "@/features/health/CareArt";
import { Wave, type WaveShape } from "@/features/shell/Wave";
import { arrange, type CastMember, type Placed } from "./cast";
import { BELOW_CUT, characterSrc } from "./images";
import styles from "./CharacterGroup.module.css";

/** El lugar de cada tamaño: la escena y lo que puede ocupar el grupo dentro de ella. */
export type Stage = {
  size: WaveShape["size"];
  width: number;
  height: number;
  /** Cuántos caben. */
  most: number;
  /** Aire sobre las cabezas. */
  air: number;
  /** Recargado a la derecha, dejando esto libre (la esquina redonda de abajo). */
  end?: number;
};

/** Medio círculo detrás de cada uno, apoyado en la orilla de abajo. */
const arc = ({ x, width, front }: Placed, stage: Stage) => {
  const r = width * stage.width * (front ? 0.62 : 0.52);
  const center = (x + width / 2) * stage.width;
  return `M${(center - r).toFixed(1)} ${stage.height}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${(center + r).toFixed(1)} ${stage.height}Z`;
};

/** El objeto, en partes del ancho del personaje, que mide casi lo mismo que su alto sobre el corte. */
const THING = 0.62;
const thingWidth = (stage: Stage) => (stage.height - stage.air) * THING;

/** Deja un solo personaje y su lugar al objeto, con los dos al centro. */
const withThing = (stage: Stage): Stage => {
  const pet = stage.height - stage.air;
  return { ...stage, most: 1, end: (stage.width - pet - thingWidth(stage)) / 2 + thingWidth(stage) };
};

/** Se mete un poco detrás de la orilla, para que no parezca que flota. */
function Thing({ kind, stage }: { kind: ArtKind; stage: Stage }) {
  const width = thingWidth(stage);
  return (
    // Ya viene en WebP y a su medida.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={artSrc(kind)}
      alt=""
      width={320}
      height={320}
      className={styles.thing}
      style={{ insetInlineEnd: percent(((stage.end ?? 0) - width) / stage.width), inlineSize: percent(width / stage.width) }}
    />
  );
}

const percent = (part: number) => `${(part * 100).toFixed(2)}%`;

/**
 * Los personajes de sus mascotas, asomados sobre lo que está debajo (prueba
 * aprobada el 28 dic 2026). Llena su contenedor; cada tamaño de pantalla tiene
 * su propio acomodo.
 */
export function CharacterGroup({ cast, stages: given, beside }: { cast: readonly CastMember[]; stages: readonly Stage[]; /** Un objeto 3D a la derecha de uno solo. */ beside?: ArtKind }) {
  const stages = beside ? given.map(withThing) : given;
  const scenes = stages.map((stage) => ({
    stage,
    placed: arrange(cast.slice(0, stage.most), { width: stage.width, height: stage.height - stage.air, end: stage.end }),
  }));
  return (
    <div className={styles.group} aria-hidden="true">
      <Wave
        shapes={scenes.map(({ stage, placed }) => ({
          size: stage.size,
          width: stage.width,
          height: stage.height,
          back: placed.filter((one) => !one.front).map((one) => arc(one, stage)).join(""),
          front: placed.filter((one) => one.front).map((one) => arc(one, stage)).join(""),
        }))}
      />
      {scenes.map(({ stage, placed }) => (
        <div key={stage.size} className={styles.stage} data-size={stage.size}>
          {placed.map(({ character, x, width, shadeOf }, index) => (
            <span
              key={index}
              className={styles.one}
              style={{
                insetInlineStart: percent(x),
                inlineSize: percent(width),
                insetBlockEnd: percent((-BELOW_CUT * width * stage.width) / stage.height),
              }}
            >
              <CharacterImage character={character} />
              {shadeOf ? (
                <span className={styles.shaded} style={{ "--of": `url(${characterSrc(character)})` } as CSSProperties}>
                  <span
                    className={styles.shade}
                    style={
                      {
                        "--by": `url(${characterSrc(shadeOf.character)})`,
                        insetInlineStart: percent((shadeOf.x - x) / width),
                        inlineSize: percent(shadeOf.width / width),
                        // Los cortes quedan a la misma altura; 728/640 es el alto de la imagen en partes de su ancho.
                        insetBlockEnd: percent(((width - shadeOf.width) * BELOW_CUT) / (width * (728 / 640))),
                      } as CSSProperties
                    }
                  />
                </span>
              ) : null}
            </span>
          ))}
          {beside ? <Thing kind={beside} stage={stage} /> : null}
        </div>
      ))}
    </div>
  );
}

/** Un personaje solo. La página lo acomoda. */
export function CharacterImage({ character, className }: { character: string; className?: string }) {
  return (
    // Ya viene en WebP y a su medida.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={characterSrc(character)} alt="" width={640} height={728} className={className ? `${styles.image} ${className}` : styles.image} />
  );
}
