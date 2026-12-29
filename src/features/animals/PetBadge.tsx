import styles from "./PetBadge.module.css";

/**
 * El gafete de una mascota (elegido por el responsable, 29 dic 2026): se monta
 * en la orilla de su foto y lleva su nombre y lo básico, sin taparle la cara.
 * Va justo después de la foto, en una pila con `gap`.
 */
export function PetBadge({
  name,
  heading = false,
  facts = [],
  text,
}: {
  name: string;
  /** En su perfil, el nombre es el título de la página. */
  heading?: boolean;
  /** Etiqueta y dato; lo que falta no va. */
  facts?: readonly { label: string; value: string }[];
  /** En lugar de los datos, una línea. */
  text?: string;
}) {
  // El nombre se achica antes que partir una palabra.
  const longestWord = Math.max(...name.split(/\s+/).map((word) => word.length));
  const fit = longestWord > 13 || name.length > 24 ? "sm" : longestWord > 10 ? "md" : undefined;
  const Name = heading ? "h1" : "p";
  return (
    <div className={`${styles.badge} enter`}>
      <span className={styles.slot} aria-hidden="true" />
      <Name className={styles.name} data-fit={fit}>
        {name}
      </Name>
      {text ? <p className={styles.text}>{text}</p> : null}
      {facts.length > 0 ? (
        <dl className={styles.facts}>
          {facts.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
