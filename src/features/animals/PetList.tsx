import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import type { AnimalSummary } from "@/server/animals";
import { PetPhoto } from "./PetPhoto";
import { speciesIcon, speciesLabel } from "./species-icon";
import styles from "./PetList.module.css";

/** Mis mascotas en lista: foto y datos básicos; dos columnas en pantallas anchas. */
export function PetList({ animals, ageOf }: { animals: AnimalSummary[]; ageOf: (animal: AnimalSummary) => string | null }) {
  const t = getMessages();
  return (
    <ul role="list" aria-label={t.myPets.listLabel} className={`${styles.list} enterList`}>
      {animals.map((animal) => {
        const age = ageOf(animal);
        return (
          <li key={animal.id}>
            <Link href={`/mis-mascotas/${animal.id}`} className={styles.row}>
              <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.photo} />
              <span className={styles.text}>
                <h2 className={styles.name} title={animal.name}>
                  {animal.name}
                </h2>
                <span className={styles.facts}>
                  <span className={styles.fact}>
                    <Icon name={speciesIcon(animal.careGroup)} />
                    {speciesLabel(animal, t.myPets.uncertainSpecies)}
                  </span>
                  {age ? (
                    <span className={styles.fact}>
                      <Icon name="cake" />
                      {age}
                    </span>
                  ) : null}
                  {animal.sex && animal.sex !== "unknown" ? (
                    <span className={styles.fact}>
                      <Icon name="venusAndMars" />
                      {t.animalProfile.sexValues[animal.sex]}
                    </span>
                  ) : null}
                </span>
              </span>
              <span className={styles.go} aria-hidden="true">
                <Icon name="arrowRight" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** La lista mientras llegan los datos. */
export function PetListSkeleton() {
  return (
    <div className={styles.list}>
      {["45%", "60%", "35%", "50%"].map((width) => (
        <div key={width} className={styles.row}>
          <Skeleton className={styles.photo} />
          <span className={styles.text}>
            <Skeleton shape="line" onCard width={width} className={styles.skeletonName} />
            <Skeleton shape="line" onCard width="80%" />
          </span>
        </div>
      ))}
    </div>
  );
}
