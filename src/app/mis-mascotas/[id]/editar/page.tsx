import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { updateAnimal } from "@/features/animals/actions";
import { AnimalForm } from "@/features/animals/AnimalForm";
import { conditionsHref } from "@/features/conditions/ConditionsRow";
import { FarewellOptions } from "@/features/farewell/FarewellOptions";
import { formValuesFrom } from "@/features/animals/form-values";
import { ArtDot, EntryRow } from "@/features/health/EntryRow";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import {
  getMyAnimal,
  getMyTimeZone,
  getSpeciesCatalog,
} from "@/server/animals";
import { requireUser } from "@/server/auth";
import { signedPhotoUrls } from "@/server/photos";
import { PageFormLoading } from "@/features/forms/FormLoading";

const t = getMessages().animalProfile;

export const metadata: Metadata = { title: t.edit, robots: { index: false } };

/** Editar el perfil básico (M-15): una sola página con los datos cargados. */
export default function EditAnimalPage(
  props: PageProps<"/mis-mascotas/[id]/editar">,
) {
  return (
    <AppShell current="pets" form>
      <Suspense fallback={<PageFormLoading />}>
        <Edit {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Edit({ params }: PageProps<"/mis-mascotas/[id]/editar">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/editar`);
  const [animal, catalog, timeZone] = await Promise.all([
    getMyAnimal(id),
    getSpeciesCatalog(),
    getMyTimeZone(user.id),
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
      key={animal.updatedAt}
      mode="edit"
      action={updateAnimal.bind(null, animal.id)}
      catalog={catalog}
      today={toIsoDate(today)}
      initialValues={formValuesFrom(animal, catalog, today)}
      page={{
        title: t.editTitle(animal.name),
        back: `/mis-mascotas/${animal.id}`,
        photo: animal.photoUrl ? { url: animal.photoUrl, source: original ?? animal.photoUrl } : undefined,
        conditions: (
          <EntryRow href={conditionsHref(animal.id)} lead={<ArtDot icon="firstAid" />} title={getMessages().conditions.title}>
            {getMessages().conditions.profile.fromEdit}
          </EntryRow>
        ),
        foot: <FarewellOptions animal={animal} />,
      }}
    />
  );
}
