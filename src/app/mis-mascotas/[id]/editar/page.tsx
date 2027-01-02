import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { updateAnimal } from "@/features/animals/actions";
import { AnimalForm } from "@/features/animals/AnimalForm";
import { MemoryForm } from "@/features/farewell/MemoryForm";
import { dateValues } from "@/features/farewell/form-values";
import { speciesIcon } from "@/features/animals/species-icon";
import { FarewellOptions } from "@/features/farewell/FarewellOptions";
import { themOf } from "@/features/farewell/them";
import { EXTRAS } from "@/features/animals/form-state";
import { formValuesFrom } from "@/features/animals/form-values";
import { formatRecordDate } from "@/features/health/format";
import { HomeSky } from "@/features/home/HomeSky";
import { SkyClock } from "@/features/home/SkyClock";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import {
  getMyAnimal,
  getMyTimeZone,
  getSpeciesCatalog,
} from "@/server/animals";
import { requireUser } from "@/server/auth";
import { contactsToReuse, listEmergencyContacts } from "@/server/contacts";
import { listConditions } from "@/server/conditions";
import { signedPhotoUrls } from "@/server/photos";
import { listMyVeterinarians } from "@/server/veterinarians";
import { PageFormLoading } from "@/features/forms/FormLoading";

const t = getMessages().animalProfile;

export const metadata: Metadata = { title: t.edit, robots: { index: false } };

/** Editar el perfil básico (M-15): una sola página con los datos cargados. */
export default function EditAnimalPage(
  props: PageProps<"/mis-mascotas/[id]/editar">,
) {
  return (
    <AppShell
      current="pets"
      form
      backdrop={
        <Suspense>
          <EditSky params={props.params} />
        </Suspense>
      }
    >
      <Suspense fallback={<PageFormLoading />}>
        <Edit {...props} />
      </Suspense>
    </AppShell>
  );
}

/** El cielo de Inicio; los datos de quien falleció ya llevan su propia noche. */
async function EditSky({ params }: Pick<PageProps<"/mis-mascotas/[id]/editar">, "params">) {
  const { id } = await params;
  await requireUser(`/mis-mascotas/${id}/editar`);
  return (await getMyAnimal(id))?.status === "deceased" ? null : (
    <>
      <HomeSky place="form" />
      <SkyClock />
    </>
  );
}

async function Edit({ params, searchParams }: PageProps<"/mis-mascotas/[id]/editar">) {
  const { id } = await params;
  const { dato } = await searchParams;
  const open = EXTRAS.find((extra) => extra === dato);
  const user = await requireUser(`/mis-mascotas/${id}/editar`);
  const [animal, catalog, timeZone, contacts, reuse, conditions, vets] = await Promise.all([
    getMyAnimal(id),
    getSpeciesCatalog(),
    getMyTimeZone(user.id),
    listEmergencyContacts(id),
    contactsToReuse(id),
    listConditions(id),
    listMyVeterinarians(),
  ]);
  // Sin vínculo de tutor tampoco se ofrece editar; la base lo impediría de todos modos.
  // Quien falleció sí se puede corregir; quien fue adoptada, no.
  const remembered = animal?.status === "deceased" && animal.canKeep;
  if (!animal || !(animal.canEdit || remembered)) notFound();

  // Para reencuadrar aquí mismo: la original si existe; si no, la grande.
  const original = animal.photoPath
    ? (await signedPhotoUrls([animal.photoPath], "original")).get(animal.photoPath)
    : undefined;
  const today = todayIn(timeZone);
  const initialValues = formValuesFrom(animal, contacts, catalog, today);
  const photo = animal.photoUrl ? { url: animal.photoUrl, source: original ?? animal.photoUrl } : undefined;
  const health = {
    pet: {
      id: animal.id,
      name: animal.name,
      photoUrl: animal.photoUrl,
      speciesSlug: animal.speciesSlug,
      them: themOf(animal),
      vet: vets.find((vet) => vet.animalIds.includes(animal.id))?.name ?? null,
      gone: remembered,
    },
    conditions,
    alerts: animal.alerts,
    declaredOn: animal.noConditionsOn && formatRecordDate(animal.noConditionsOn, "day", "short"),
    vets,
  };
  if (remembered) {
    return (
      <MemoryForm
        key={animal.updatedAt}
        catalog={catalog}
        today={toIsoDate(today)}
        pet={{
          id: animal.id,
          name: animal.name,
          them: themOf(animal),
          icon: speciesIcon(animal.careGroup),
          photo,
          kind: initialValues,
          birth: dateValues(animal.birthDate, animal.birthDatePrecision, "none"),
          death: { ...dateValues(animal.deceasedOn, animal.deceasedPrecision, "none"), words: animal.farewellWords ?? undefined },
          health,
        }}
      />
    );
  }
  return (
    // Otra versión de los datos = formulario nuevo, aunque Next conserve la página anterior.
    // Solo los de este formulario: anotar un antecedente no debe borrar lo que se lleva escrito.
    <AnimalForm
      key={JSON.stringify([initialValues, animal.photoPath, open])}
      mode="edit"
      action={updateAnimal.bind(null, animal.id)}
      catalog={catalog}
      today={toIsoDate(today)}
      initialValues={initialValues}
      page={{
        title: t.editTitle(animal.name),
        back: `/mis-mascotas/${animal.id}`,
        photo,
        conditions: health,
        open,
        reuse,
        foot: <FarewellOptions animal={animal} />,
      }}
    />
  );
}
