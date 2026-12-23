import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { PetPhoto } from "@/features/animals/PetPhoto";
import type { PastAnimal } from "@/server/animals";
import styles from "./Farewell.module.css";

/** Contenido de la tarjeta de quien ya no está: su foto, su nombre y una línea. */
export function PastBody({ animal, line }: { animal: Pick<PastAnimal, "id" | "name" | "photoUrl">; line: string | null }) {
  return (
    <>
      <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.pastPhoto} />
      <span className={styles.pastText}>
        <span className={styles.pastName}>{animal.name}</span>
        {line ? <span className={styles.muted}>{line}</span> : null}
      </span>
      <Icon name="chevronRight" />
    </>
  );
}

/** Tarjeta con un corazón que lleva a otra pantalla: «Ya no están contigo» o un aniversario. */
export function HeartCard({ href, title, text, className }: { href: string; title: ReactNode; text: string; className?: string }) {
  return (
    <Link href={href} className={className ? `${styles.past} ${className}` : styles.past}>
      <span className={styles.pastIcon} aria-hidden="true">
        <Icon name="heart" />
      </span>
      <span className={styles.pastText}>
        <span className={styles.pastName}>{title}</span>
        <span className={styles.muted}>{text}</span>
      </span>
      <Icon name="chevronRight" />
    </Link>
  );
}
