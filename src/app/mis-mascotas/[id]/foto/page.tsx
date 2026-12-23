import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { type Milestone, milestoneSlug, parseMilestone } from "@/domain/celebrations/celebrations";
import {
  type PhotoTarget,
  removeAnimalPhoto,
  uploadAnimalPhoto,
} from "@/features/animals/photo-actions";
import { PhotoForm } from "@/features/animals/PhotoForm";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { REMEMBER_ICONS } from "@/features/farewell/remember-state";
import { AppShell } from "@/features/shell/AppShell";
import { CornerBlob } from "@/features/shell/CornerBlob";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listPhotos } from "@/server/gallery";
import { signedPhotoUrls } from "@/server/photos";
import styles from "./page.module.css";
import { FormLoading } from "@/features/forms/FormLoading";

const t = getMessages().animalPhoto;
const remember = getMessages().farewell.remember;

export const metadata: Metadata = {
  title: getMessages().animalProfile.photoAdd,
  robots: { index: false },
};

/**
 * Fotos de una mascota (solo tutores): reencuadrar o borrar la que se estaba
 * viendo (`?foto=<id>`; si no, la principal) o elegir otra, que queda como
 * principal. Con `?nueva=1` o `?festejo=birthday-2` se agrega a la galería
 * sin cambiar la principal. Con `?alta=1` es el paso 4 de «Registrar
 * mascota»: la mascota ya está guardada y la foto se puede omitir.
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
  const user = await requireUser(`/mis-mascotas/${id}/foto`);
  const [animal, query] = await Promise.all([getMyAnimal(id), searchParams]);
  if (!animal || !animal.canKeep) notFound();

  const registering = query.alta === "1";
  /** Quien ya falleció termina en su recuerdo, sin «¡Listo!». */
  const remembering = registering && animal.status === "deceased";
  const milestone = parseMilestone(query.festejo);
  const adding = !registering && (milestone !== null || query.nueva === "1");
  /** Desde la foto en grande: abre directo el editor y regresa a la galería. */
  const reframing = !registering && !adding && query.encuadrar === "1";
  const photos = adding ? [] : await listPhotos(animal.id, await getMyTimeZone(user.id));
  const shown =
    photos.find((photo) => photo.id === query.foto) ?? photos.find((photo) => photo.path === animal.photoPath);
  // Para reencuadrar: la original si existe (fotos guardadas desde el editor); si no, la grande.
  const original = shown ? (await signedPhotoUrls([shown.path], "original")).get(shown.path) : undefined;
  const profileHref = `/mis-mascotas/${animal.id}`;
  const backHref = adding
    ? `${profileHref}?vista=fotos`
    : reframing && shown
      ? `${profileHref}?vista=fotos&foto=${shown.id}`
      : profileHref;
  const target: PhotoTarget = {
    mode: remembering ? "main" : registering ? "register" : adding || reframing ? "gallery" : "main",
    milestone: milestone ? milestoneSlug(milestone) : undefined,
    current: shown?.id,
  };

  return (
    <>
      {registering && !remembering ? <CornerBlob /> : null}
      <div className={styles.screen} data-card="">
        <ScreenBar
          back={registering ? undefined : { href: backHref, label: t.back }}
        >
          {adding ? photoTitle(animal.name, milestone) : t.title(animal.name)}
        </ScreenBar>
        <div
          className={styles.body}
          data-has-photo={shown ? "" : undefined}
        >
          {shown ? (
            <figure className={styles.current}>
              <PetPhoto
                id={animal.id}
                name={animal.name}
                url={shown.large}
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
            key={`${animal.updatedAt}-${shown?.id ?? query.festejo ?? "nueva"}`}
            upload={uploadAnimalPhoto.bind(null, animal.id, target)}
            remove={
              shown
                ? removeAnimalPhoto.bind(null, animal.id, shown.id)
                : undefined
            }
            secondary={
              registering
                ? { href: remembering ? profileHref : `/mis-mascotas/${animal.id}/listo`, label: t.skip }
                : { href: backHref, label: getMessages().ui.cancel }
            }
            note={registering ? t.changeLater : undefined}
            currentSource={original ?? shown?.large}
            startReframing={reframing}
            step={
              registering
                ? {
                    saved: t.saved(animal.name, animal.sex === "female"),
                    framing: t.framing(animal.name),
                    ...(remembering ? { icons: REMEMBER_ICONS, text: remember.step(4, remember.stepNames[3]) } : {}),
                  }
                : undefined
            }
          />
        </div>
      </div>
    </>
  );
}

/** «Luna a los 2 años», «Coral, 3 años en casa» o «Otra foto de Luna». */
function photoTitle(name: string, milestone: Milestone | null): string {
  if (!milestone) return t.titleNew(name);
  const words = getMessages().celebrations;
  const { kind, number } = milestone;
  if (kind === "home") return t.titleHome(name, words.years(number));
  if (kind === "month") return number === 1 ? t.titleFirstMonth(name) : t.titleAge(name, words.months(number));
  return number === 1 ? t.titleFirstYear(name) : t.titleAge(name, words.years(number));
}
