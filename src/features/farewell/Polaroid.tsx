import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import type { Adopted } from "./past";
import styles from "./Polaroid.module.css";

/** Su foto instantánea, cuadrada y completa, con el sello «Adoptado»; `plain`: solo con su nombre. */
export function Polaroid({ pet, plain = false }: { plain?: boolean; pet: Pick<Adopted, "name" | "icon" | "photo" | "photoLarge" | "them" | "since"> }) {
  const t = getMessages().farewell.past;
  return (
    <span className={styles.polaroid}>
      <span className={styles.frame}>
        <span className={styles.photo}>
          {pet.photo ? (
            // La foto ya viene en su tamaño y con caché propia (/fotos).
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pet.photo} srcSet={pet.photoLarge ? `${pet.photo} 320w, ${pet.photoLarge} 1200w` : undefined} sizes="16rem" alt="" loading="lazy" />
          ) : (
            <Icon name={pet.icon} />
          )}
        </span>
        <Seal them={pet.them} since={pet.since} />
      </span>
      <b className={styles.name}>{pet.name}</b>
      {plain ? null : <span className={styles.since}>{t.newHome}</span>}
    </span>
  );
}

/** Sello de tinta azul «Adoptado» o «Adoptada», con el año si se sabe. */
function Seal({ them, since }: Pick<Adopted, "them" | "since">) {
  const t = getMessages().farewell.past;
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
