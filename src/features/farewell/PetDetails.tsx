import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { Block } from "@/design-system/patterns";
import { breedKind } from "@/domain/animals/breed";
import { isPetColor } from "@/domain/animals/color";
import { formatMicrochip } from "@/domain/animals/microchip";
import { splitAlerts } from "@/domain/conditions/conditions";
import { CopyButton } from "@/features/animals/CopyButton";
import { conditionLabel } from "@/features/conditions/format";
import { formatRecordDate } from "@/features/health/format";
import { getMessages } from "@/i18n";
import type { AnimalDetail } from "@/server/animals";
import type { Condition } from "@/server/conditions";
import styles from "./Memory.module.css";

/** «Sus datos» de quien ya no está: solo lo que se sabe, en cuadros. */
export function PetDetails({
  animal,
  conditions,
  editHref,
}: {
  animal: AnimalDetail;
  conditions: readonly Condition[];
  /** Con él, el lápiz para corregirlos. */
  editHref?: string;
}) {
  const t = getMessages().farewell.memory;
  const profile = getMessages().animalProfile;
  const { looks } = getMessages();
  const breed = breedKind(animal.speciesSlug);
  const date = (iso: string | null, precision: AnimalDetail["birthDatePrecision"]) =>
    iso && precision ? formatRecordDate(iso, precision, "short") : null;
  const facts: { label: string; value: ReactNode; wide?: boolean }[] = [
    { label: t.born, value: date(animal.birthDate, animal.birthDatePrecision) },
    { label: t.died, value: date(animal.deceasedOn, animal.deceasedPrecision) },
    { label: breed === "none" ? t.breed : profile.breedLabels[breed], value: animal.breed },
    { label: profile.sex, value: animal.sex && animal.sex !== "unknown" ? profile.sexValues[animal.sex] : null },
    {
      label: animal.sex === "female" ? profile.sterilizedFemale : profile.sterilized,
      value: animal.sterilized && animal.sterilized !== "unknown" ? profile.sterilizedValues[animal.sterilized] : null,
    },
    { label: looks.color, value: isPetColor(animal.color) ? looks.colors[animal.color] : null },
    { label: profile.marksShort, value: animal.marks, wide: true },
    {
      label: getMessages().conditions.title,
      value: [...conditions.map(conditionLabel), ...splitAlerts(animal.alerts)].join("\n"),
      wide: true,
    },
    {
      label: profile.microchip,
      value: animal.microchip ? (
        <span className={styles.chip}>
          {formatMicrochip(animal.microchip)}
          <CopyButton text={animal.microchip} />
        </span>
      ) : null,
      wide: true,
    },
  ];
  const known = facts.filter(({ value }) => value !== null && value !== "");
  if (known.length === 0 && !editHref) return null;
  return (
    <Block tone="soft">
      <div className={styles.cardHead}>
        <h2>{t.details}</h2>
        {editHref ? (
          <Link href={editHref} className={styles.round} aria-label={t.edit}>
            <Icon name="pencil" />
          </Link>
        ) : null}
      </div>
      {known.length > 0 ? (
        <dl className={styles.facts}>
          {known.map(({ label, value, wide }) => (
            <div key={label} data-wide={wide || undefined}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className={styles.note}>{t.noDetails}</p>
      )}
    </Block>
  );
}
