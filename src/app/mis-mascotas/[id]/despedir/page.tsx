import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { speciesIcon } from "@/features/animals/species-icon";
import { FarewellForm } from "@/features/farewell/FarewellForm";
import type { FarewellValues } from "@/features/farewell/form-state";
import { themOf } from "@/features/farewell/them";
import { PageFormLoading } from "@/features/forms/FormLoading";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { type AnimalDetail, getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = { title: getMessages().farewell.died, robots: { index: false } };

/** Despedir a una mascota, o corregir después la fecha y las palabras. */
export default function FarewellPage(props: PageProps<"/mis-mascotas/[id]/despedir">) {
  return (
    <AppShell current="pets" calm form>
      <Suspense fallback={<PageFormLoading />}>
        <Farewell {...props} />
      </Suspense>
    </AppShell>
  );
}

function valuesOf({ deceasedOn, deceasedPrecision, farewellWords, status }: AnimalDetail): FarewellValues {
  return {
    precision: deceasedPrecision ?? (status === "deceased" ? "none" : "day"),
    day: deceasedPrecision === "day" ? (deceasedOn ?? undefined) : undefined,
    month: deceasedOn && deceasedPrecision === "month" ? String(Number(deceasedOn.slice(5, 7))) : undefined,
    year: deceasedOn && deceasedPrecision !== "day" ? deceasedOn.slice(0, 4) : undefined,
    words: farewellWords ?? undefined,
  };
}

async function Farewell({ params }: PageProps<"/mis-mascotas/[id]/despedir">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/despedir`);
  const [animal, timeZone] = await Promise.all([getMyAnimal(id), getMyTimeZone(user.id)]);
  // Quien está en el archivo primero vuelve a la lista.
  if (!animal?.canKeep) notFound();
  const editing = animal.status === "deceased";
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
      initial={valuesOf(animal)}
      editing={editing}
      today={toIsoDate(todayIn(timeZone))}
    />
  );
}
