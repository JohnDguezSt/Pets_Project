import type { Metadata } from "next";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { createAnimal } from "@/features/animals/actions";
import { AnimalForm } from "@/features/animals/AnimalForm";
import { HomeSky } from "@/features/home/HomeSky";
import { SkyClock } from "@/features/home/SkyClock";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyTimeZone, getSpeciesCatalog } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { PageFormLoading } from "@/features/forms/FormLoading";

const t = getMessages().animalForm;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/**
 * Registrar mascota (M-08). Solo nombre y especie son obligatorios. En tableta
 * y computadora, todo en una página, con la foto; en celular, por pasos: se guarda al
 * terminar el paso 4 y la foto (paso 5) va en /mis-mascotas/[id]/foto?alta=1.
 */
export default function NewAnimalPage() {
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
