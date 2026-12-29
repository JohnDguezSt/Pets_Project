import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import { breedKind } from "@/domain/animals/breed";
import { isPetColor } from "@/domain/animals/color";
import { formatMicrochip } from "@/domain/animals/microchip";
import { CopyButton } from "@/features/animals/CopyButton";
import { AddPhoto } from "@/features/gallery/AddPhoto";
import { formatRecordDate } from "@/features/health/format";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import styles from "./PetFacts.module.css";

const t = getMessages().animalProfile;
const { looks } = getMessages();

/**
 * Lo que no va sobre la foto: nacimiento, esterilización, señas y microchip. El
 * sexo y la raza solo salen aquí si faltan, con su enlace para agregarlos.
 */
export function PetFacts({ animal }: { animal: AnimalDetail }) {
  const editHref = `/mis-mascotas/${animal.id}/editar` as const;
  const breed = breedKind(animal.speciesSlug);
  const birth =
    animal.birthDate && animal.birthDatePrecision ? formatRecordDate(animal.birthDate, animal.birthDatePrecision, "short") : null;

  const facts: { label: string; value: ReactNode; add: string; optional?: boolean }[] = [
    { label: t.birth, value: birth, add: t.addBirth },
    ...(animal.sex && animal.sex !== "unknown" ? [] : [{ label: t.sex, value: animal.sex ? t.sexValues[animal.sex] : null, add: t.addSex }]),
    {
      label: animal.sex === "female" ? t.sterilizedFemale : t.sterilized,
      value: animal.sterilized ? t.sterilizedValues[animal.sterilized] : null,
      add: t.addSterilized,
    },
    ...(animal.breed || breed === "none" ? [] : [{ label: t.breedLabels[breed], value: null, add: t.addBreed[breed], optional: true }]),
    {
      label: looks.color,
      value: isPetColor(animal.color) ? looks.colors[animal.color] : null,
      add: looks.addColor,
      optional: true,
    },
    { label: t.marksShort, value: animal.marks ? <span className={styles.marks}>{animal.marks}</span> : null, add: t.addMarks, optional: true },
    {
      label: t.microchip,
      value: animal.microchip ? (
        <span className={styles.chip}>
          {formatMicrochip(animal.microchip)}
          <CopyButton text={animal.microchip} />
        </span>
      ) : null,
      add: t.addMicrochip,
      optional: true,
    },
  ];

  return (
    <section aria-labelledby="details-title" className={styles.details}>
      <h2 id="details-title" className={styles.title}>
        {t.detailsTitle}
      </h2>
      <dl className={styles.facts}>
        {facts
          .filter((fact) => fact.value || animal.canEdit || !fact.optional)
          .map((fact) => (
            <div key={fact.label} className={styles.fact}>
              <dt>{fact.label}</dt>
              <dd>
                {fact.value ??
                  (animal.canEdit ? (
                    <Link href={editHref} aria-label={fact.add}>
                      {t.add}
                    </Link>
                  ) : (
                    t.notRecorded
                  ))}
              </dd>
            </div>
          ))}
      </dl>
      {animal.canEdit ? (
        <div className={styles.actions}>
          <ButtonLink href={editHref} variant="neutral" aria-label={t.edit}>
            <Icon name="pencil" />
            {t.editShort}
          </ButtonLink>
          <AddPhoto animalId={animal.id} look="name" />
        </div>
      ) : null}
    </section>
  );
}
