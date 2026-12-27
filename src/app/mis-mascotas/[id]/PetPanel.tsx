import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { breedKind } from "@/domain/animals/breed";
import { conditionsHref } from "@/features/conditions/ConditionsRow";
import { AddPhoto } from "@/features/gallery/AddPhoto";
import { PhotoCaption, PhotoCarousel } from "@/features/gallery/Gallery";
import { formatRecordDate } from "@/features/health/format";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import { MarksAndChip } from "./MarksAndChip";
import styles from "./PetPanel.module.css";

const t = getMessages().animalProfile;

/** El bloque de color con su foto cuadrada y sus botones; igual mientras carga. */
function Panel({ photo, back, actions, children }: { photo: ReactNode; back: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.panel}>
      <div className={styles.hero}>
        {photo}
        {back}
        {actions}
      </div>
      <div className={styles.info}>{children}</div>
    </div>
  );
}

const BackLink = ({ href, label }: { href: string; label: string }) => (
  <Link href={href} className={styles.back} aria-label={label}>
    <Icon name="arrowLeft" />
  </Link>
);

/** Un dato; si falta y se puede editar, un enlace para agregarlo. */
function Fact({ icon, label, value, addHref, addLabel }: { icon: IconName; label: string; value: string | null; addHref?: string; addLabel?: string }) {
  return (
    <div className={styles.fact}>
      <dt>
        <Icon name={icon} />
        {label}
      </dt>
      <dd>
        {value ??
          (addHref ? (
            <Link href={addHref} aria-label={addLabel}>
              {t.add}
            </Link>
          ) : (
            t.notRecorded
          ))}
      </dd>
    </div>
  );
}

/** Sus afecciones y alergias, a la vista; lleva a su página si se pueden cambiar. */
function Conditions({ href, summary }: { href?: string; summary: string }) {
  const content = (
    <>
      <Icon name="firstAid" />
      <span className={styles.alertsText}>
        {getMessages().conditions.title}
        <b>{summary}</b>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={styles.alerts}>
      {content}
      <Icon name="chevronRight" size="sm" />
    </Link>
  ) : (
    <div className={styles.alerts}>{content}</div>
  );
}

/** Todo lo que es de la mascota: su foto, su nombre y sus datos (maqueta aprobada el 25 dic 2026). */
export function PetPanel({
  animal,
  conditions,
  age,
  back,
}: {
  animal: AnimalDetail;
  /** Sus antecedentes en una línea; null si no hay nada anotado. */
  conditions: string | null;
  age: string | null;
  back: { href: string; label: string };
}) {
  const editHref = `/mis-mascotas/${animal.id}/editar` as const;
  const addHref = animal.canEdit ? editHref : undefined;
  const breed = breedKind(animal.speciesSlug);
  const birth =
    animal.birthDate && animal.birthDatePrecision ? formatRecordDate(animal.birthDate, animal.birthDatePrecision, "short") : null;
  const pending = [
    birth ? null : t.pendingNames.birth,
    animal.sex ? null : t.pendingNames.sex,
    animal.sterilized ? null : t.pendingNames.sterilized,
  ].filter((item) => item !== null);
  // El nombre se achica antes que partir una palabra.
  const longestWord = Math.max(...animal.name.split(/\s+/).map((word) => word.length));
  const fit = longestWord > 13 || animal.name.length > 24 ? "sm" : longestWord > 10 ? "md" : undefined;

  return (
    <Panel
      photo={<PhotoCarousel className={styles.photo} />}
      back={<BackLink {...back} />}
      actions={
        animal.canEdit ? (
          <div className={styles.actions}>
            <Link href={editHref} aria-label={t.edit}>
              <Icon name="pencil" />
            </Link>
            <AddPhoto animalId={animal.id} look="icon" />
          </div>
        ) : null
      }
    >
      <PhotoCaption />
      <h1 className={styles.name} data-fit={fit}>
        {animal.name}
      </h1>
      {animal.breed ? (
        <p className={styles.breed}>{animal.breed}</p>
      ) : addHref && breed !== "none" ? (
        <Link href={addHref} className={styles.breed}>
          {t.addBreed[breed]}
        </Link>
      ) : null}

      <section aria-labelledby="details-title" className={styles.details}>
        <h2 id="details-title" className="visuallyHidden">
          {t.detailsTitle}
        </h2>
        <dl className={styles.facts}>
          {age ? <Fact icon="cake" label={t.age} value={age} /> : null}
          <Fact icon="calendar" label={t.birth} value={birth} addHref={addHref} addLabel={t.addBirth} />
          <Fact
            icon="venusAndMars"
            label={t.sex}
            value={animal.sex ? t.sexValues[animal.sex] : null}
            addHref={addHref}
            addLabel={t.addSex}
          />
          <Fact
            icon="shieldCheck"
            label={animal.sex === "female" ? t.sterilizedFemale : t.sterilized}
            value={animal.sterilized ? t.sterilizedValues[animal.sterilized] : null}
            addHref={addHref}
            addLabel={t.addSterilized}
          />
        </dl>
        {pending.length > 0 && addHref ? (
          <p className={styles.pending}>
            <Icon name="warning" />
            <span>
              {t.pending(pending.join(" y ").replace(/ y (?=.* y )/g, ", "))} <Link href={addHref}>{t.complete}</Link>
            </span>
          </p>
        ) : null}
        {conditions ? <Conditions href={animal.canEdit ? conditionsHref(animal.id) : undefined} summary={conditions} /> : null}
        {animal.marks || animal.microchip ? (
          <MarksAndChip marks={animal.marks} microchip={animal.microchip} />
        ) : addHref ? (
          <Link href={addHref} className={styles.button} data-look="outline">
            {t.addMarks}
          </Link>
        ) : null}
      </section>

      {animal.canEdit ? (
        <div className={styles.wideActions}>
          <Link href={editHref} className={styles.button} aria-label={t.edit}>
            <Icon name="pencil" />
            {t.editShort}
          </Link>
          <AddPhoto animalId={animal.id} look="name" className={styles.addPhoto} />
        </div>
      ) : null}
    </Panel>
  );
}

/** El bloque mientras llegan los datos: su forma y «Volver» ya están. */
export function PetPanelLoading() {
  return (
    <Panel photo={<Skeleton className={styles.photo} />} back={<BackLink href="/mis-mascotas" label={t.back} />}>
      <Skeleton shape="line" width="40%" />
      <Skeleton className={styles.nameLoading} width="55%" />
      <div className={styles.facts}>
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className={styles.factLoading} />
        ))}
      </div>
    </Panel>
  );
}
