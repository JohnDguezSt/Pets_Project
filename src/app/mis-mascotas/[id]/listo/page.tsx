import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, Carved, CarvedBlob } from "@/design-system/patterns";
import { ButtonLink } from "@/design-system/primitives";
import { speciesIcon } from "@/features/animals/species-icon";
import { PageFormLoading } from "@/features/forms/FormLoading";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal } from "@/server/animals";
import { requireUser } from "@/server/auth";
import styles from "./page.module.css";

const t = getMessages().animalDone;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Final de «Registrar mascota» por pasos: ya se guardó, y qué sigue. */
export default function AnimalDonePage(props: PageProps<"/mis-mascotas/[id]/listo">) {
  return (
    <AppShell current="pets">
      <Suspense fallback={<PageFormLoading />}>
        <Done {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Done({ params, searchParams }: PageProps<"/mis-mascotas/[id]/listo">) {
  const { id } = await params;
  await requireUser(`/mis-mascotas/${id}/listo`);
  const [animal, query] = await Promise.all([getMyAnimal(id), searchParams]);
  if (!animal) notFound();
  const profile = `/mis-mascotas/${animal.id}`;

  return (
    <div className={`${styles.page} enterList`}>
      <Carved className={styles.band}>
        <CarvedBlob shape={1} className={styles.art}>
          <Icon name="sparkles" />
        </CarvedBlob>
        <div className={styles.head}>
          <h1>{t.title}</h1>
          <p>{t.text(animal.name)}</p>
        </div>
        <div className={styles.photo}>
          {animal.photoUrl ? (
            // Foto privada: no pasa por la optimización de Next.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={animal.photoUrl} alt={getMessages().animalProfile.photoAlt(animal.name)} />
          ) : (
            <Icon name={speciesIcon(animal.careGroup)} />
          )}
        </div>
        <div>
          <p className={styles.name}>{animal.name}</p>
          <p>{animal.breed ?? animal.speciesName}</p>
        </div>
      </Carved>
      {query.aviso === "alta-sin-foto" ? (
        <Alert tone="warning" announce="polite">
          {t.noticeNoPhoto}
        </Alert>
      ) : null}
      <ButtonLink href={profile} block>
        {t.view}
      </ButtonLink>
      <ButtonLink href={`${profile}/registrar/vacuna`} variant="secondary" block>
        <Icon name="syringe" />
        {t.vaccine}
      </ButtonLink>
      <ButtonLink href="/mis-mascotas" variant="ghost" block>
        {t.back}
      </ButtonLink>
    </div>
  );
}
