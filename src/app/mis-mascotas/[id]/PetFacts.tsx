import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import { breedKind } from "@/domain/animals/breed";
import { isPetColor } from "@/domain/animals/color";
import { formatMicrochip } from "@/domain/animals/microchip";
import { CopyButton } from "@/features/animals/CopyButton";
import type { Extra } from "@/features/animals/form-state";
import { AddPhoto } from "@/features/gallery/AddPhoto";
import { formatRecordDate } from "@/features/health/format";
import { telHref } from "@/features/vets/vet-view";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import type { EmergencyContact } from "@/server/contacts";
import styles from "./PetFacts.module.css";

const t = getMessages().animalProfile;
const { looks } = getMessages();

/**
 * Lo que no va sobre la foto: nacimiento, esterilización, señas y microchip. El
 * sexo y la raza solo salen aquí si faltan, con su enlace para agregarlos.
 */
export function PetFacts({ animal, contacts }: { animal: AnimalDetail; contacts: readonly EmergencyContact[] }) {
  const editHref = `/mis-mascotas/${animal.id}/editar` as const;
  const breed = breedKind(animal.speciesSlug);
  const birth =
    animal.birthDate && animal.birthDatePrecision ? formatRecordDate(animal.birthDate, animal.birthDatePrecision, "short") : null;

  const facts: { label: string; value: ReactNode; add: string; open?: Extra; optional?: boolean }[] = [
    { label: t.birth, value: birth, add: t.addBirth, open: "birth" },
    ...(animal.sex && animal.sex !== "unknown" ? [] : [{ label: t.sex, value: animal.sex ? t.sexValues[animal.sex] : null, add: t.addSex, open: "sex" as const }]),
    {
      label: animal.sex === "female" ? t.sterilizedFemale : t.sterilized,
      value: animal.sterilized ? t.sterilizedValues[animal.sterilized] : null,
      add: t.addSterilized,
      open: "sex",
    },
    ...(animal.breed || breed === "none" ? [] : [{ label: t.breedLabels[breed], value: null, add: t.addBreed[breed], optional: true }]),
    {
      label: looks.color,
      value: isPetColor(animal.color) ? looks.colors[animal.color] : null,
      add: looks.addColor,
      optional: true,
    },
    { label: t.marksShort, value: animal.marks ? <span className={styles.marks}>{animal.marks}</span> : null, add: t.addMarks, open: "identity", optional: true },
    {
      label: t.microchip,
      value: animal.microchip ? (
        <span className={styles.chip}>
          {formatMicrochip(animal.microchip)}
          <CopyButton text={animal.microchip} />
        </span>
      ) : null,
      add: t.addMicrochip,
      open: "identity",
      optional: true,
    },
    {
      label: t.handling,
      value: animal.handling ? <span className={styles.marks}>{animal.handling}</span> : null,
      add: t.addHandling,
      open: "care",
      optional: true,
    },
    {
      label: t.emergency,
      value:
        contacts.length > 0 ? (
          <span className={styles.contacts}>
            {contacts.map((contact) => (
              <span key={contact.phone}>
                <a href={telHref(contact.phone)} aria-label={t.callContact(contact.name)}>
                  {contact.name}
                </a>
                {contact.relation ? <small>{contact.relation}</small> : null}
              </span>
            ))}
          </span>
        ) : null,
      add: t.addEmergency,
      open: "contacts",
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
                    <Link href={fact.open ? `${editHref}?dato=${fact.open}` : editHref} aria-label={fact.add}>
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
