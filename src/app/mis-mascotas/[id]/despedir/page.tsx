import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { speciesIcon } from "@/features/animals/species-icon";
import { FarewellForm } from "@/features/farewell/FarewellForm";
import { themOf } from "@/features/farewell/them";
import { FormLoading } from "@/features/forms/FormLoading";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = { title: getMessages().farewell.died, robots: { index: false } };

/** Despedir a una mascota. */
export default function FarewellPage(props: PageProps<"/mis-mascotas/[id]/despedir">) {
  return (
    <AppShell current="pets" calm>
      <Suspense fallback={<FormLoading />}>
        <Farewell {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Farewell({ params }: PageProps<"/mis-mascotas/[id]/despedir">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/despedir`);
  const [animal, timeZone] = await Promise.all([getMyAnimal(id), getMyTimeZone(user.id)]);
  // Quien está en el archivo primero vuelve a la lista.
  if (!animal?.canKeep) notFound();
  // Ya se despidió: sus datos se corrigen todos juntos.
  if (animal.status === "deceased") redirect(`/mis-mascotas/${animal.id}/editar`);
  return (
    <FarewellForm
      key={animal.updatedAt}
      pet={{
        id: animal.id,
        name: animal.name,
        them: themOf(animal),
        icon: speciesIcon(animal.careGroup),
        photo: animal.photoUrl ?? undefined,
        birthDate: animal.birthDate,
      }}
      initial={{ precision: "day" }}
      today={toIsoDate(todayIn(timeZone))}
    />
  );
}
