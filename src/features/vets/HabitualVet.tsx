"use client";

import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { ArtDot, EntryRow } from "@/features/health/EntryRow";
import { getMessages } from "@/i18n";
import type { Veterinarian } from "@/server/veterinarians";
import { useVetWindow } from "./useVetWindow";
import { telHref, type VetPet } from "./vet-view";
import styles from "./HabitualVet.module.css";

/** En el Resumen de la mascota: su veterinario habitual, con su teléfono a un toque, o la invitación a agregarlo. */
export function HabitualVet({ animalId, vets, pets }: { animalId: string; vets: readonly Veterinarian[]; pets: readonly VetPet[] }) {
  const t = getMessages().vets;
  const { add, element } = useVetWindow(pets);
  const vet = vets.find((item) => item.animalIds.includes(animalId));
  const page = `/veterinarios?mascota=${animalId}`;
  return (
    <>
      {vet ? (
        <div className={styles.card}>
          <Link href={page} className={styles.link}>
            <ArtDot icon="stethoscope" />
            <span className={styles.text}>
              <span className={styles.kicker}>{t.habitual.kicker}</span>
              <span className={styles.name}>{vet.name}</span>
              {vet.clinic ?? vet.address}
            </span>
          </Link>
          {vet.phone ? (
            <a href={telHref(vet.phone)} className={styles.call} aria-label={t.callTo(vet.name)}>
              <Icon name="phone" />
            </a>
          ) : null}
        </div>
      ) : (
        <EntryRow
          {...(vets.length > 0 ? { href: page } : { onClick: () => add([animalId]) })}
          lead={<ArtDot icon="stethoscope" />}
          tone="add"
          title={t.habitual.add}
        >
          {t.habitual.addText}
        </EntryRow>
      )}
      {element}
    </>
  );
}
