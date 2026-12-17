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
  alt = "",
  className,
}: {
  id: string;
  name: string;
  url: string | null;
  alt?: string;
  className?: string;
}) {
  const cls = className ? `${styles.photo} ${className}` : styles.photo;
  if (url) {
    // Enlace firmado y temporal de un bucket privado: no pasa por la optimización de Next.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={alt} className={cls} />;
  }
  return (
    <span className={cls} data-tone={placeholderTone(id)} aria-hidden="true">
      <span className={styles.initial}>{initialOf(name)}</span>
    </span>
  );
}
