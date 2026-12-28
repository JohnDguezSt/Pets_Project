import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { getMessages } from "@/i18n";
import { HomeSection } from "./HomeSection";
import styles from "./Home.module.css";

export type RowPet = {
  id: string;
  name: string;
  /** Solo en años, para que quepa sobre la foto. */
  age: string | null;
  photoUrl: string | null;
  photoLargeUrl: string | null;
  /** «Cumple hoy». */
  tag: string | null;
};

/** Las que caben en el ancho mayor; con esas ya no hay lugar para «Agregar mascota». */
const MOST = 4;

/**
 * «Tus mascotas» de Inicio: 2, 3 o 4 fotos cuadradas según el ancho; las demás
 * se deslizan o se ven en «Ver las N». Si sobra lugar, es «Agregar mascota».
 */
export function PetsRow({ pets, className }: { pets: readonly RowPet[]; className?: string }) {
  const t = getMessages().home;
  return (
    <HomeSection title={t.pets} link={pets.length > 1 ? { href: "/mis-mascotas", label: t.seeAll(pets.length) } : undefined} className={className}>
      <ul role="list" aria-label={t.carousel} className={`${styles.pets} enterList`} data-count={Math.min(pets.length, MOST)}>
        {pets.map((pet) => (
          <li key={pet.id} className={styles.slot}>
            <Link href={`/mis-mascotas/${pet.id}`} className={styles.pet}>
              <PetPhoto id={pet.id} name={pet.name} url={pet.photoUrl} largeUrl={pet.photoLargeUrl} sizes="(width >= 43.75rem) 18rem, 46vw" className={styles.photo} />
              {pet.tag ? (
                <span className={styles.petTag}>
                  <Icon name="cake" size="sm" />
                  {pet.tag}
                </span>
              ) : null}
              <span className={styles.caption}>
                <span className={styles.petName} title={pet.name}>
                  {pet.name}
                </span>
                {pet.age}
              </span>
            </Link>
          </li>
        ))}
        {pets.length < MOST ? (
          <li className={`${styles.slot} ${styles.hole}`}>
            <Link href="/mis-mascotas/nueva" className={styles.add}>
              <Icon name="plus" />
              {t.addPet}
            </Link>
          </li>
        ) : null}
      </ul>
    </HomeSection>
  );
}

/** Las fotos mientras llegan las mascotas. */
export function PetsRowLoading({ className }: { className?: string }) {
  const t = getMessages();
  return (
    <HomeSection title={t.home.pets} className={className}>
      <span role="status" className="visuallyHidden">
        {t.ui.loadingPets}
      </span>
      <div className={styles.pets} data-loading aria-hidden="true">
        {Array.from({ length: MOST }, (_, index) => (
          <Skeleton key={index} className={`${styles.slot} ${styles.petSkeleton}`} />
        ))}
      </div>
    </HomeSection>
  );
}
