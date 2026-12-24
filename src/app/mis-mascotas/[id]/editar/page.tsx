import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { updateAnimal } from "@/features/animals/actions";
import { AnimalForm } from "@/features/animals/AnimalForm";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { FarewellOptions } from "@/features/farewell/FarewellOptions";
import { themOf } from "@/features/farewell/them";
import { formValuesFrom } from "@/features/animals/form-values";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import {
  getMyAnimal,
  getMyTimeZone,
  getSpeciesCatalog,
} from "@/server/animals";
import { requireUser } from "@/server/auth";
import { signedPhotoUrls } from "@/server/photos";
import styles from "./page.module.css";
import { PageFormLoading } from "@/features/forms/FormLoading";

const t = getMessages().animalProfile;

export const metadata: Metadata = { title: t.edit, robots: { index: false } };

/** Editar el perfil básico (M-15): una sola pantalla con los datos cargados. */
export default function EditAnimalPage(
  props: PageProps<"/mis-mascotas/[id]/editar">,
) {
  return (
    <AppShell current="pets">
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

  // Para reencuadrar en la página de escritorio: la original si existe; si no, la grande.
  const original = animal.photoPath
    ? (await signedPhotoUrls([animal.photoPath], "original")).get(animal.photoPath)
    : undefined;
  const today = todayIn(timeZone);
  const profileHref = `/mis-mascotas/${animal.id}`;
  return (
    <>
    {/* Otra versión de los datos = formulario nuevo, aunque Next conserve la página anterior. */}
    <AnimalForm
      key={animal.updatedAt}
      mode="edit"
      action={updateAnimal.bind(null, animal.id)}
      catalog={catalog}
      today={toIsoDate(today)}
      initialValues={formValuesFrom(animal, catalog, today)}
      page={{
        title: t.editTitle(animal.name),
        back: profileHref,
        photo: animal.photoUrl ? { url: animal.photoUrl, source: original ?? animal.photoUrl } : undefined,
        aside: <FarewellOptions look="aside" animalId={animal.id} name={animal.name} them={themOf(animal)} />,
      }}
      header={
        <>
          <ScreenBar
            back={{
              href: profileHref,
              label: getMessages().animalForm.backToProfile,
            }}
          >
            {t.editTitle(animal.name)}
          </ScreenBar>
          <div className={styles.avatar}>
            <PetPhoto
              id={animal.id}
              name={animal.name}
              url={animal.photoUrl}
              className={styles.avatarPhoto}
            />
            <Link
              href={`/mis-mascotas/${animal.id}/foto`}
              className={styles.camera}
              aria-label={animal.photoUrl ? t.photoChange : t.photoAdd}
            >
              <Icon name="camera" />
            </Link>
          </div>
        </>
      }
    />
    <div className={styles.farewell}>
      <FarewellOptions look="card" animalId={animal.id} name={animal.name} them={themOf(animal)} />
    </div>
    </>
  );
}
