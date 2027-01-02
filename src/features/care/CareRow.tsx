import { type CarePet, type CareState, hasCare, knowsLifestyle, suggestCare } from "@/domain/care/suggest";
import { ArtDot, EntryRow } from "@/features/health/EntryRow";
import { getMessages } from "@/i18n";

/**
 * Una sola tarjeta en el perfil: cuánto hay para preguntar al veterinario. En el
 * Resumen solo sale si hay algo, o si falta contar cómo vive; en Salud, siempre
 * (`always`), para poder cambiar lo que se respondió.
 */
export function CareRow({
  animalId,
  name,
  pet,
  state,
  today,
  always = false,
}: {
  animalId: string;
  name: string;
  pet: CarePet;
  state: CareState;
  today: string;
  always?: boolean;
}) {
  const t = getMessages().care;
  if (!hasCare(pet)) return null;
  const { ask } = suggestCare(pet, state, today);
  const href = `/mis-mascotas/${animalId}/preguntar`;
  if (ask.length > 0) {
    const vaccines = ask.filter(({ item }) => item.kind === "vaccine").length;
    return (
      <EntryRow href={href} lead={<ArtDot icon="circleHelp" />} kicker={t.row.kicker} title={t.row.count(vaccines, ask.length - vaccines)}>
        {pet.conditions.length > 0 ? t.row.basisConditions : t.row.basis}
      </EntryRow>
    );
  }
  if (!knowsLifestyle(pet.species, state.traits)) {
    return (
      <EntryRow href={href} lead={<ArtDot icon="circleHelp" />} tone="add" title={t.lifestyle.title(name)}>
        {t.row.tellUs}
      </EntryRow>
    );
  }
  return always ? (
    <EntryRow href={href} lead={<ArtDot icon="circleHelp" />} kicker={t.row.kicker} title={t.empty.title}>
      {t.row.review}
    </EntryRow>
  ) : null;
}
