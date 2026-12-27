import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { hasCareCatalog } from "@/domain/care/suggest";
import { DetailLoading } from "@/features/animals/DetailPage";
import { carePet } from "@/features/care/care-pet";
import { CareBoard } from "@/features/care/CareBoard";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { getCareState } from "@/server/care";
import { listHealthRecords } from "@/server/health";
import { listTreatments } from "@/server/treatments";

export const metadata: Metadata = { title: getMessages().care.pageTitle, robots: { index: false } };

/** Vacunas y revisiones para preguntar al veterinario, según la especie, la edad, la raza y cómo vive. */
export default function CarePage(props: PageProps<"/mis-mascotas/[id]/preguntar">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<DetailLoading />}>
        <Care {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Care({ params }: PageProps<"/mis-mascotas/[id]/preguntar">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/preguntar`);
  const [animal, timeZone] = await Promise.all([getMyAnimal(id), getMyTimeZone(user.id)]);
  if (!animal?.canEdit || !hasCareCatalog(animal.speciesSlug)) notFound();
  const [records, treatments, state] = await Promise.all([listHealthRecords(id), listTreatments(id), getCareState(id, timeZone)]);
  if (!state) throw new Error("No se pudieron leer las sugerencias");
  return (
    <CareBoard
      animal={{
        id: animal.id,
        name: animal.name,
        photoUrl: animal.photoUrl,
        female: animal.sex === "female",
        sterilized: animal.sterilized === "yes",
      }}
      pet={carePet(animal, records)}
      state={state}
      treatments={treatments.filter((item) => item.status === "active").map((item) => item.medication)}
      today={toIsoDate(todayIn(timeZone))}
    />
  );
}
