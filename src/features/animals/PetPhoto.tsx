import { placeholderTone, initialOf } from "./species-icon";
import styles from "./PetPhoto.module.css";

/**
 * Foto de la mascota a sangre, o su inicial sobre un color sólido si no
 * tiene. `alt` vacío cuando el nombre ya está escrito al lado.
 */
export function PetPhoto({
  id,
  name,
  url,
  largeUrl,
  sizes,
  alt = "",
  className,
}: {
  id: string;
  name: string;
  url: string | null;
  /** La misma foto en grande; el navegador elige una u otra según `sizes`. */
  largeUrl?: string | null;
  sizes?: string;
  alt?: string;
  className?: string;
}) {
  const cls = className ? `${styles.photo} ${className}` : styles.photo;
  if (url) {
    // Enlace firmado y temporal de un bucket privado: no pasa por la optimización de Next.
    const srcSet = largeUrl ? `${url} 320w, ${largeUrl} 1200w` : undefined;
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} srcSet={srcSet} sizes={srcSet && sizes} alt={alt} className={cls} />;
  }
  return (
    <span className={cls} data-tone={placeholderTone(id)} aria-hidden="true">
      <span className={styles.initial}>{initialOf(name)}</span>
    </span>
  );
}
