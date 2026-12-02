import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container, Stack } from "@/design-system/layout";
import { removeAnimalPhoto, uploadAnimalPhoto } from "@/features/animals/photo-actions";
import { PhotoForm } from "@/features/animals/PhotoForm";
import { getMessages } from "@/i18n";
import { getMyAnimal } from "@/server/animals";
import { requireUser } from "@/server/auth";
import styles from "../page.module.css";

const t = getMessages().animalPhoto;

export const metadata: Metadata = { title: getMessages().animalProfile.photoAdd, robots: { index: false } };

/** Agregar, cambiar o quitar la foto principal (solo tutores). */
export default function AnimalPhotoPage(props: PageProps<"/mis-mascotas/[id]/foto">) {
  return (
    <Container as="main" width="reading" className={styles.page}>
      <Suspense fallback={<p>{getMessages().ui.loading}</p>}>
        <Photo {...props} />
      </Suspense>
    </Container>
  );
}

async function Photo({ params }: PageProps<"/mis-mascotas/[id]/foto">) {
  const { id } = await params;
  await requireUser(`/mis-mascotas/${id}/foto`);
  const animal = await getMyAnimal(id);
  if (!animal || !animal.canEdit) notFound();

  return (
    <Stack gap="lg">
      <h1>{t.title(animal.name)}</h1>
      {animal.photoUrl ? (
        <figure className={styles.figure}>
          {/* Enlace firmado y temporal de un bucket privado: no se optimiza ni se guarda en caché pública. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={animal.photoUrl} alt={getMessages().animalProfile.photoAlt(animal.name)} className={styles.photo} />
          <figcaption className={styles.caption}>{t.current}</figcaption>
        </figure>
      ) : null}
      <PhotoForm
        key={animal.updatedAt}
        upload={uploadAnimalPhoto.bind(null, animal.id)}
        remove={animal.photoPath ? removeAnimalPhoto.bind(null, animal.id) : undefined}
        backHref={`/mis-mascotas/${animal.id}`}
      />
    </Stack>
  );
}
