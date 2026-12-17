import type { Metadata } from "next";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { createAnimal } from "@/features/animals/actions";
import { AnimalForm } from "@/features/animals/AnimalForm";
import { AppShell } from "@/features/shell/AppShell";
import { CornerBlob } from "@/features/shell/CornerBlob";
import { getMessages } from "@/i18n";
import { getMyTimeZone, getSpeciesCatalog } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { FormLoading } from "@/features/forms/FormLoading";

const t = getMessages().animalForm;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/**
 * Registrar mascota (M-08) por pasos. Solo nombre y especie son
 * obligatorios; la mascota se guarda al terminar el paso 3 y la foto
 * (paso 4) va en /mis-mascotas/[id]/foto?alta=1.
 */
export default function NewAnimalPage() {
  return (
    <AppShell current="pets">
      <CornerBlob />
      <Suspense fallback={<FormLoading card />}>
        <Form />
      </Suspense>
    </AppShell>
  );
}

async function Form() {
  const user = await requireUser("/mis-mascotas/nueva");
  const [catalog, timeZone] = await Promise.all([getSpeciesCatalog(), getMyTimeZone(user.id)]);
  return <AnimalForm mode="create" action={createAnimal} catalog={catalog} today={toIsoDate(todayIn(timeZone))} />;
}
