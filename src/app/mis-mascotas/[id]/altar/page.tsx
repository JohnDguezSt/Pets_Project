import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { firstAltar, toysFor } from "@/domain/animals/altar";
import { AltarEditor } from "@/features/altar/AltarEditor";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { speciesIcon } from "@/features/animals/species-icon";
import { FormLoading } from "@/features/forms/FormLoading";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getAltar } from "@/server/altar";
import { getMyAnimal } from "@/server/animals";
import { requireUser } from "@/server/auth";

const t = getMessages().altar;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Poner o arreglar el altar de una mascota que falleció. */
export default function AltarPage(props: PageProps<"/mis-mascotas/[id]/altar">) {
  return (
    <AppShell current="pets" calm>
      <Suspense fallback={<FormLoading />}>
        <EditAltar {...props} />
      </Suspense>
    </AppShell>
  );
}

async function EditAltar({ params }: PageProps<"/mis-mascotas/[id]/altar">) {
  const { id } = await params;
  await requireUser(`/mis-mascotas/${id}/altar`);
  const animal = await getMyAnimal(id);
  if (animal?.status !== "deceased" || !animal.canKeep) notFound();
  const altar = await getAltar(animal.id);
  return (
    <>
      <ScreenBar back={{ href: `/mis-mascotas/${animal.id}`, label: t.back }}>{t.title}</ScreenBar>
      <AltarEditor
        // Otro altar guardado = editor nuevo, aunque Next conserve la página anterior.
        key={JSON.stringify(altar)}
        animalId={animal.id}
        pet={{ name: animal.name, photos: animal.photoUrl ? [animal.photoUrl] : [], icon: speciesIcon(animal.careGroup) }}
        initial={altar ?? firstAltar(animal.careGroup)}
        toys={toysFor(animal.careGroup)}
        placed={altar !== null}
      />
    </>
  );
}
