import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { ButtonLink } from "@/design-system/primitives";
import { RegisterMenu } from "./RegisterMenu";
import { getMessages } from "@/i18n";
import type { AnimalSummary } from "@/server/animals";
import type { HealthRecord } from "@/server/health";
import { formatRecordDate, formatUntil } from "./format";
import { recordHref } from "./HealthParts";
import styles from "./NextCare.module.css";

/** Cuántas fechas se muestran en Inicio; el resto, en el perfil de cada animal. */
const SHOWN = 3;
/** Tomas de hoy que caben antes de las vacunas (maqueta, sección 16). */
const DOSES_SHOWN = 2;

/** Una toma pendiente de hoy, ya lista para mostrar. */
export type NextDose = { id: string; animalId: string; medication: string; dose: string; time: string; late: boolean };

/**
 * «Próximos cuidados» de Inicio (maqueta, secciones 14 y 16): primero las
 * tomas pendientes de hoy (máximo 2) y después las próximas vacunas que
 * indicó el veterinario, de todas las mascotas. Solo dentro de la app:
 * todavía no avisa por correo ni notificación.
 */
export function NextCare({
  upcoming,
  doses = [],
  animals,
  today,
  className,
}: {
  upcoming: readonly HealthRecord[];
  doses?: readonly NextDose[];
  animals: readonly AnimalSummary[];
  today: string;
  className?: string;
}) {
  const t = getMessages().home.nextCare;
  const byId = new Map(animals.map((animal) => [animal.id, animal]));
  const todayDoses = doses.filter((dose) => byId.has(dose.animalId)).slice(0, DOSES_SHOWN);
  const vaccines = upcoming.filter((record) => byId.has(record.animalId));
  const shown = vaccines.slice(0, Math.max(SHOWN - todayDoses.length, 1));
  const rest = vaccines.length - shown.length;

  return (
    <section className={className ? `${styles.card} ${className}` : styles.card} aria-labelledby="next-care-title">
      <div className={styles.head}>
        <Icon name="calendar" className={styles.icon} />
        <h2 id="next-care-title" className={styles.title}>
          {t.title}
        </h2>
        <Link href="/agenda" className={styles.seeAgenda}>
          {t.seeAgenda}
          <Icon name="arrowRight" size="sm" />
        </Link>
      </div>
      {shown.length > 0 || todayDoses.length > 0 ? (
        <ul role="list" className={`${styles.list} enterList`}>
          {todayDoses.map((dose) => {
            const animal = byId.get(dose.animalId)!;
            return (
              <li key={dose.id}>
                <Link href="/agenda" className={styles.item}>
                  <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.avatar} />
                  <span className={styles.text}>
                    <span className={styles.name}>
                      {dose.medication} · {animal.name}
                    </span>
                    <span className={styles.meta}>{dose.dose}</span>
                    <span className={styles.when} data-kind={dose.late ? "late" : "dose"}>
                      {dose.late ? t.pendingSince(dose.time) : t.todayAt(dose.time)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
          {shown.map((record) => {
            const animal = byId.get(record.animalId)!;
            const due = record.vaccine!.nextDueOn!;
            const until = formatUntil(due, today);
            return (
              <li key={record.id}>
                <Link href={recordHref(record)} className={styles.item}>
                  <PetPhoto id={animal.id} name={animal.name} url={animal.photoUrl} className={styles.avatar} />
                  <span className={styles.text}>
                    <span className={styles.name}>{record.vaccine!.name}</span>
                    <span className={styles.meta}>
                      {animal.name} · {formatRecordDate(due, "day", "short")}
                    </span>
                    <span className={styles.when}>{until.charAt(0).toUpperCase() + until.slice(1)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={`${styles.emptyBox} enter`}>
          <p className={styles.emptyTitle}>{animals.length > 0 ? t.emptyTitle : t.noPetsTitle}</p>
          <p className={styles.empty}>{animals.length > 0 ? t.empty : t.noPetsText}</p>
          <div className={styles.emptyAction}>
            {animals.length > 0 ? (
              <RegisterMenu
                animals={animals.map((animal) => ({ id: animal.id, name: animal.name, photoUrl: animal.photoUrl }))}
                block="mobile"
              />
            ) : (
              <ButtonLink href="/mis-mascotas/nueva" block="mobile">
                <Icon name="plus" />
                {t.addPet}
              </ButtonLink>
            )}
          </div>
        </div>
      )}
      {rest > 0 ? <p className={styles.more}>{t.more(rest)}</p> : null}
    </section>
  );
}

/** La tarjeta mientras llegan las fechas: el título ya está, la lista en esqueleto. */
export function NextCareLoading({ className }: { className?: string }) {
  const t = getMessages().home.nextCare;
  return (
    <section className={className ? `${styles.card} ${className}` : styles.card} aria-labelledby="next-care-title">
      <div className={styles.head}>
        <Icon name="calendar" className={styles.icon} />
        <h2 id="next-care-title" className={styles.title}>
          {t.title}
        </h2>
      </div>
      <Skeleton className={styles.itemSkeleton} />
    </section>
  );
}
