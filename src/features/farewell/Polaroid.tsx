import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import styles from "./Adopted.module.css";
import type { Adopted } from "./past";
import type { Them } from "./them";

const t = getMessages().farewell.past;

/** El sello «Adoptado». Es una ilustración: sus colores viven aquí, como los del altar. */
export function Seal({ them, since }: { them: Them; since: string | null }) {
  return (
    <svg className={styles.seal} viewBox="-64 -64 128 128" role="img" aria-label={t.seal(them)}>
      <circle r="61" fill="#fff" />
      <g fill="none" stroke="#1d5486" strokeLinecap="round" strokeLinejoin="round">
        <circle r="57" strokeWidth="4" />
        <circle r="49" strokeWidth="2" strokeDasharray="1 6" />
        <g transform="translate(-13 -45) scale(1.1)" strokeWidth="2.2">
          <path d="M3 11 12 3l9 8v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
          <path d="M12 17.6c-2.4-1.5-3.6-2.8-3.6-4.4a2 2 0 0 1 3.6-1.2 2 2 0 0 1 3.6 1.2c0 1.6-1.2 2.9-3.6 4.4Z" fill="#1d5486" />
        </g>
      </g>
      <rect x="-63" y="-15" width="126" height="32" rx="7" fill="#1d5486" />
      <text y="8.5" fontSize="23" fontWeight="800" textAnchor="middle" fill="#fff">
        {t.seal(them)}
      </text>
      {since ? (
        <text y="37" fontSize="15" fontWeight="700" textAnchor="middle" fill="#1d5486">
          {since}
        </text>
      ) : null}
    </svg>
  );
}

/** Su foto instantánea con el sello encima. */
export function Polaroid({ pet, caption = false }: { pet: Pick<Adopted, "name" | "icon" | "photo" | "photoLarge" | "them" | "since">; caption?: boolean }) {
  return (
    <span className={styles.polaroid} data-big="">
      <PolaroidPhoto pet={pet} sizes="(width >= 64rem) 20rem, 14rem" />
      <Seal them={pet.them} since={pet.since} />
      {caption ? (
        <>
          <span className={styles.name}>{pet.name}</span>
          <span className={styles.since}>{t.newHome}</span>
        </>
      ) : null}
    </span>
  );
}

export function PolaroidPhoto({ pet, sizes }: { pet: Pick<Adopted, "icon" | "photo" | "photoLarge">; sizes: string }) {
  return (
    <span className={styles.photo}>
      {pet.photo ? (
        // La foto ya viene en su tamaño y con caché propia (/fotos).
        // eslint-disable-next-line @next/next/no-img-element
        <img src={pet.photo} srcSet={pet.photoLarge ? `${pet.photo} 320w, ${pet.photoLarge} 1200w` : undefined} sizes={sizes} alt="" loading="lazy" />
      ) : (
        <Icon name={pet.icon} />
      )}
    </span>
  );
}
