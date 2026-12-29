import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { updateAnimal } from "@/features/animals/actions";
import { AnimalForm } from "@/features/animals/AnimalForm";
import { conditionsHref } from "@/features/conditions/ConditionsRow";
import { FarewellOptions } from "@/features/farewell/FarewellOptions";
import { EXTRAS } from "@/features/animals/form-state";
import { formValuesFrom } from "@/features/animals/form-values";
import { ArtDot, EntryRow } from "@/features/health/EntryRow";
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
import { signedPhotoUrls } from "@/server/photos";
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
        <>
          <HomeSky place="form" />
          <SkyClock />
        </>
      }
    >
      <Suspense fallback={<PageFormLoading />}>
        <Edit {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Edit({ params, searchParams }: PageProps<"/mis-mascotas/[id]/editar">) {
  const { id } = await params;
  const { dato } = await searchParams;
  const open = EXTRAS.find((extra) => extra === dato);
  const user = await requireUser(`/mis-mascotas/${id}/editar`);
  const [animal, catalog, timeZone, contacts, reuse] = await Promise.all([
    getMyAnimal(id),
    getSpeciesCatalog(),
    getMyTimeZone(user.id),
    listEmergencyContacts(id),
    contactsToReuse(id),
  ]);
  // Sin vínculo de tutor tampoco se ofrece editar; la base lo impediría de todos modos.
  if (!animal || !animal.canEdit) notFound();

  // Para reencuadrar aquí mismo: la original si existe; si no, la grande.
  const original = animal.photoPath
    ? (await signedPhotoUrls([animal.photoPath], "original")).get(animal.photoPath)
    : undefined;
  const today = todayIn(timeZone);
  return (
    // Otra versión de los datos = formulario nuevo, aunque Next conserve la página anterior.
    <AnimalForm
      key={`${animal.updatedAt}${open ?? ""}`}
      mode="edit"
      action={updateAnimal.bind(null, animal.id)}
      catalog={catalog}
      today={toIsoDate(today)}
      initialValues={formValuesFrom(animal, contacts, catalog, today)}
      page={{
        title: t.editTitle(animal.name),
        back: `/mis-mascotas/${animal.id}`,
        photo: animal.photoUrl ? { url: animal.photoUrl, source: original ?? animal.photoUrl } : undefined,
        conditions: (
          <EntryRow href={conditionsHref(animal.id)} lead={<ArtDot icon="firstAid" />} title={getMessages().conditions.title}>
            {getMessages().animalForm.handlingHealth}
          </EntryRow>
        ),
        open,
        reuse,
        foot: <FarewellOptions animal={animal} />,
      }}
    />
  );
}
