import Link from "next/link";
import { Skeleton } from "@/design-system/patterns";
import { getMessages } from "@/i18n";
import { MemoriesCard } from "./PetFillers";
import { PetKind } from "./PetKind";
import type { PetsShown } from "./PetMosaic";
import { PetNotice } from "./PetNotice";
import { PetPhoto } from "./PetPhoto";
import styles from "./PetList.module.css";

/** Mis mascotas en lista: foto y datos básicos; varias columnas si caben. */
export function PetList({ animals, ages, notices, past, searching = false }: PetsShown) {
  const t = getMessages();
  return (
    <ul role="list" aria-label={t.myPets.listLabel} className={`${styles.list} enterList`}>
      {animals.map((animal) => {
        const age = ages[animal.id];
        return (
          <li key={animal.id}>
            <Link href={`/mis-mascotas/${animal.id}`} className={styles.row}>
              <span className={styles.photo}>
                <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} />
              </span>
              <span className={styles.text}>
                <h2 className={styles.name} title={animal.name}>
                  {animal.name}
                </h2>
                <span>
                  <PetKind animal={animal} />
                  {animal.sex && animal.sex !== "unknown" ? ` · ${t.animalProfile.sexValues[animal.sex]}` : null}
                </span>
                {age ? <span>{age}</span> : null}
              </span>
              <PetNotice notice={notices[animal.id]} className={styles.notice} />
            </Link>
          </li>
        );
      })}
      {searching ? null : (
        <li>
          <MemoriesCard count={past} />
        </li>
      )}
    </ul>
  );
}

/** La lista mientras llegan los datos. */
export function PetListSkeleton() {
  return (
    <div className={styles.list}>
      {["45%", "60%", "35%", "50%"].map((width) => (
        <div key={width} className={styles.row}>
          <span className={styles.photo}>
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
