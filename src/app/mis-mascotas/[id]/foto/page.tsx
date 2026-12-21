import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  removeAnimalPhoto,
  uploadAnimalPhoto,
} from "@/features/animals/photo-actions";
import { PhotoForm } from "@/features/animals/PhotoForm";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { AppShell } from "@/features/shell/AppShell";
import { CornerBlob } from "@/features/shell/CornerBlob";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import { getMyAnimal } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { signedPhotoUrls } from "@/server/photos";
import styles from "./page.module.css";
import { FormLoading } from "@/features/forms/FormLoading";

const t = getMessages().animalPhoto;

export const metadata: Metadata = {
  title: getMessages().animalProfile.photoAdd,
  robots: { index: false },
};

/**
 * Agregar, cambiar o quitar la foto principal (solo tutores). Con `?alta=1`
 * es el paso 4 de «Registrar mascota»: la mascota ya está guardada y la foto
 * se puede omitir.
 */
export default function AnimalPhotoPage(
  props: PageProps<"/mis-mascotas/[id]/foto">,
) {
  return (
    <AppShell current="pets">
      <Suspense fallback={<FormLoading card />}>
        <Photo {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Photo({
  params,
  searchParams,
}: PageProps<"/mis-mascotas/[id]/foto">) {
  const { id } = await params;
  await requireUser(`/mis-mascotas/${id}/foto`);
  const [animal, query] = await Promise.all([getMyAnimal(id), searchParams]);
  if (!animal || !animal.canEdit) notFound();

  const registering = query.alta === "1";
  // Para reencuadrar: la original si existe (fotos guardadas desde el editor); si no, la grande.
  const original = animal.photoPath
    ? (await signedPhotoUrls([animal.photoPath], "original")).get(
        animal.photoPath,
      )
    : undefined;
  const profileHref = `/mis-mascotas/${animal.id}`;

  return (
    <>
      {registering ? <CornerBlob /> : null}
      <div className={styles.screen} data-card="">
        <ScreenBar
          back={registering ? undefined : { href: profileHref, label: t.back }}
        >
          {t.title(animal.name)}
        </ScreenBar>
        <div
          className={styles.body}
          data-has-photo={animal.photoUrl ? "" : undefined}
        >
          {animal.photoUrl ? (
            <figure className={styles.current}>
              <PetPhoto
                id={animal.id}
                name={animal.name}
                url={animal.photoUrl}
                alt={getMessages().animalProfile.photoAlt(animal.name)}
                className={styles.currentPhoto}
              />
              <figcaption className={styles.caption}>
                <Icon name="image" size="sm" />
                {t.current}
              </figcaption>
            </figure>
          ) : null}
          <PhotoForm
            key={animal.updatedAt}
            upload={uploadAnimalPhoto.bind(null, animal.id, registering)}
            remove={
              animal.photoPath
                ? removeAnimalPhoto.bind(null, animal.id)
                : undefined
            }
            secondary={
              registering
                ? { href: `/mis-mascotas/${animal.id}/listo`, label: t.skip }
                : { href: profileHref, label: getMessages().ui.cancel }
            }
            note={registering ? t.changeLater : undefined}
            currentSource={original ?? animal.photoUrl ?? undefined}
            step={
              registering
                ? {
                    saved: t.saved(animal.name, animal.sex === "female"),
                    framing: t.framing(animal.name),
                  }
                : undefined
            }
          />
        </div>
      </div>
    </>
  );
}
