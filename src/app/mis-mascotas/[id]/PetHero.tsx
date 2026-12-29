import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { breedKind } from "@/domain/animals/breed";
import { PetBadge } from "@/features/animals/PetBadge";
import { AddPhoto } from "@/features/gallery/AddPhoto";
import { PhotoCaption, PhotoCarousel } from "@/features/gallery/Gallery";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import styles from "./PetHero.module.css";

const t = getMessages().animalProfile;

/** La forma de la portada: la foto llena su contenedor; igual mientras carga. */
function Hero({ photo, back, actions }: { photo: ReactNode; back: { href: string; label: string }; actions?: ReactNode }) {
  return (
    <div className={styles.hero}>
      {photo}
      <Link href={back.href} className={styles.back} aria-label={back.label}>
        <Icon name="arrowLeft" />
      </Link>
      {actions}
    </div>
  );
}

/** El protagonista del perfil: su foto de orilla a orilla y, montado en ella, su gafete. */
export function PetHero({ animal, age, back }: { animal: AnimalDetail; age: string | null; back: { href: string; label: string } }) {
  const breed = breedKind(animal.speciesSlug);
  const facts = [
    { label: t.age, value: age },
    { label: t.sex, value: animal.sex && animal.sex !== "unknown" ? t.sexValues[animal.sex] : null },
    { label: t.breedLabels[breed === "none" ? "either" : breed], value: animal.breed },
  ].flatMap(({ label, value }) => (value ? [{ label, value }] : []));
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
      />
      <PetBadge heading name={animal.name} facts={facts} />
      <PhotoCaption />
    </div>
  );
}

/** La portada mientras llegan los datos: su forma y «Volver» ya están. */
export function PetHeroLoading() {
  return (
    <div className={styles.wrap}>
      <Hero photo={<Skeleton className={styles.photo} />} back={{ href: "/mis-mascotas", label: t.back }} />
      <Skeleton className={styles.badge} />
    </div>
  );
}
