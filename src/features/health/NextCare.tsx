import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { getMessages } from "@/i18n";
import type { AnimalSummary } from "@/server/animals";
import type { HealthRecord } from "@/server/health";
import { formatRecordDate, formatUntil } from "./format";
import { recordHref } from "./HealthParts";
import styles from "./NextCare.module.css";

/** Cuántas fechas se muestran en Inicio; el resto, en el perfil de cada animal. */
const SHOWN = 3;

/**
 * «Próximos cuidados» de Inicio (maqueta, sección 14): las próximas vacunas
 * que indicó el veterinario, de todas las mascotas. Solo dentro de la app:
 * todavía no avisa por correo ni notificación.
 */
export function NextCare({
  upcoming,
  animals,
  today,
  className,
}: {
  upcoming: readonly HealthRecord[];
  animals: readonly AnimalSummary[];
  today: string;
  className?: string;
}) {
  const t = getMessages().home.nextCare;
  const byId = new Map(animals.map((animal) => [animal.id, animal]));
  const shown = upcoming.filter((record) => byId.has(record.animalId)).slice(0, SHOWN);
  const rest = upcoming.filter((record) => byId.has(record.animalId)).length - shown.length;

  return (
    <section className={className ? `${styles.card} ${className}` : styles.card} aria-labelledby="next-care-title">
      <div className={styles.head}>
        <Icon name="calendar" className={styles.icon} />
        <h2 id="next-care-title" className={styles.title}>
          {t.title}
        </h2>
      </div>
      {shown.length > 0 ? (
        <ul role="list" className={`${styles.list} enterList`}>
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
        <p className={styles.empty}>{t.empty}</p>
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
