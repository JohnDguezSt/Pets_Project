import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { blobClip, Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import { AddPet, MemoriesCard } from "./PetFillers";
import { PetKind } from "./PetKind";
import type { PetsShown } from "./PetMosaic";
import { PetNotice } from "./PetNotice";
import { PetPhoto } from "./PetPhoto";
import styles from "./PetList.module.css";

/** Dos formas orgánicas que se alternan. */
const SHAPES = [blobClip(0), blobClip(1)];

/** Mis mascotas en lista: foto y datos básicos; varias columnas si caben. */
export function PetList({ animals, ages, notices, past, searching = false }: PetsShown) {
  const t = getMessages();
  return (
    <ul role="list" aria-label={t.myPets.listLabel} className={`${styles.list} enterList`}>
      {animals.map((animal, i) => {
        const age = ages[animal.id];
        return (
          <li key={animal.id}>
            <Link href={`/mis-mascotas/${animal.id}`} className={styles.row}>
              <span className={styles.photo} style={{ clipPath: SHAPES[i % 2] }}>
                <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} />
              </span>
              <span className={styles.text}>
                <h2 className={styles.name} title={animal.name}>
                  {animal.name}
                </h2>
                <span className={styles.facts}>
                  <span className={styles.fact}>
                    <PetKind animal={animal} />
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
              <PetNotice notice={notices[animal.id]} className={styles.notice} />
              <span className={styles.go} aria-hidden="true">
                <Icon name="arrowRight" />
              </span>
            </Link>
          </li>
        );
      })}
      {searching ? null : (
        <>
          <li>
            <AddPet />
          </li>
          <li>
            <MemoriesCard count={past} />
          </li>
        </>
      )}
    </ul>
  );
}

/** La lista mientras llegan los datos. */
export function PetListSkeleton() {
  return (
    <div className={styles.list}>
      {["45%", "60%", "35%", "50%"].map((width, i) => (
        <div key={width} className={styles.row}>
          <span className={styles.photo} style={{ clipPath: SHAPES[i % 2] }}>
            <Skeleton className={styles.skeletonPhoto} />
          </span>
          <span className={styles.text}>
            <Skeleton shape="line" onCard width={width} className={styles.skeletonName} />
            <Skeleton shape="line" onCard width="80%" />
          </span>
        </div>
      ))}
    </div>
  );
}
