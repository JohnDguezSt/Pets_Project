import { Icon } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import type { Concern } from "@/domain/diary/summary";
import { getMessages } from "@/i18n";
import styles from "./Summary.module.css";

/** La tabla «Cuándo acudir a un veterinario» de la que salen los plazos. Falta la revisión de un veterinario. */
const SOURCE = "https://www.merckvetmanual.com/es-us/multimedia/table/cu%C3%A1ndo-acudir-a-un-veterinario";

/** Lo que se le notó estos días y cómo pedir que lo revisen. Siempre con su referencia; nunca un diagnóstico. */
export function VetCard({ petId, sex, concerns, phone, canBook }: { petId: string; sex: string | null; concerns: readonly Concern[]; phone: string | null; canBook: boolean }) {
  const t = getMessages().diary.vetCard;
  const { signs } = getMessages().diary;
  const stomach = concerns.some(({ key }) => key === "vomits" || key === "soft_stool");
  return (
    <section className={`${styles.card} ${styles.vet}`}>
      <h2>{sex === "female" ? t.titleFemale : t.title}</h2>
      <ul role="list" className={styles.signs}>
        {concerns.map(({ key, days }) => (
          <li key={key}>{t.days(key === "low" ? t.low : signs[key], days)}</li>
        ))}
      </ul>
      {canBook || phone ? (
        <div className={styles.actions}>
          {canBook ? <ButtonLink href={`/mis-mascotas/${petId}/registrar/cita`}>{t.book}</ButtonLink> : null}
          {phone ? (
            <ButtonLink variant="neutral" href={`tel:${phone.replace(/[^+\d]/g, "")}`}>
              <Icon name="phone" />
              {t.call}
            </ButtonLink>
          ) : null}
        </div>
      ) : null}
      <p className={styles.source}>
        {stomach ? t.stomach : t.general} {t.urgent} {t.source}{" "}
        <a href={SOURCE} target="_blank" rel="noreferrer">
          {t.sourceName}
        </a>
        . {t.notDiagnosis}
      </p>
    </section>
  );
}
