import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { AddPhoto } from "@/features/gallery/AddPhoto";
import { PhotoCaption, PhotoCarousel } from "@/features/gallery/Gallery";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import styles from "./PetHero.module.css";

const t = getMessages().animalProfile;

/** La forma de la portada: la foto llena su contenedor; igual mientras carga. */
function Hero({ photo, back, actions, children }: { photo: ReactNode; back: { href: string; label: string }; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.hero}>
      {photo}
      {children}
      <Link href={back.href} className={styles.back} aria-label={back.label}>
        <Icon name="arrowLeft" />
      </Link>
      {actions}
    </div>
  );
}

/**
 * El protagonista del perfil (maqueta limpia, 28 dic 2026): su foto, con el
 * nombre, la edad, el sexo y la raza en la parte baja para no taparle la cara.
 */
export function PetHero({ animal, age, back }: { animal: AnimalDetail; age: string | null; back: { href: string; label: string } }) {
  const about = [age, animal.sex && animal.sex !== "unknown" ? t.sexValues[animal.sex] : null, animal.breed].filter(Boolean).join(" · ");
  // El nombre se achica antes que partir una palabra.
  const longestWord = Math.max(...animal.name.split(/\s+/).map((word) => word.length));
  const fit = longestWord > 13 || animal.name.length > 24 ? "sm" : longestWord > 10 ? "md" : undefined;
  return (
    <div className={styles.wrap}>
      <Hero
        photo={<PhotoCarousel className={styles.photo} />}
        back={back}
        actions={
          animal.canEdit ? (
            <div className={styles.actions}>
              <Link href={`/mis-mascotas/${animal.id}/editar`} aria-label={t.edit}>
                <Icon name="pencil" />
              </Link>
              <AddPhoto animalId={animal.id} look="icon" />
            </div>
          ) : null
        }
      >
        <span className={styles.veil} aria-hidden="true" />
        <div className={styles.data}>
          <h1 className={styles.name} data-fit={fit}>
            {animal.name}
          </h1>
          {about ? <p className={styles.about}>{about}</p> : null}
        </div>
      </Hero>
      <PhotoCaption />
    </div>
  );
}

/** La portada mientras llegan los datos: su forma y «Volver» ya están. */
export function PetHeroLoading() {
  return (
    <div className={styles.wrap}>
      <Hero photo={<Skeleton className={styles.photo} />} back={{ href: "/mis-mascotas", label: t.back }} />
    </div>
  );
}
