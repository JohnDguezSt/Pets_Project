import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { FarewellForm } from "@/features/farewell/FarewellForm";
import type { FarewellValues } from "@/features/farewell/form-state";
import { themOf } from "@/features/farewell/them";
import { FormLoading } from "@/features/forms/FormLoading";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { type AnimalDetail, getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";

const t = getMessages().farewell.form;

export const metadata: Metadata = { title: getMessages().farewell.died, robots: { index: false } };

/** Despedir a una mascota, o corregir después la fecha y las palabras. */
export default function FarewellPage(props: PageProps<"/mis-mascotas/[id]/despedir">) {
  return (
    <AppShell current="pets" calm>
      <Suspense fallback={<FormLoading />}>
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
  const back = editing ? `/mis-mascotas/${animal.id}` : `/mis-mascotas/${animal.id}/editar`;
  return (
    <>
      <ScreenBar back={{ href: back, label: editing ? t.backToMemory : t.back }}>{editing ? t.editTitle : t.title(animal.name)}</ScreenBar>
      <FarewellForm
        key={animal.updatedAt}
        animalId={animal.id}
        them={themOf(animal)}
        initial={valuesOf(animal)}
        editing={editing}
        today={toIsoDate(todayIn(timeZone))}
        cancelHref={back}
      />
    </>
  );
}
