import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DetailLoading } from "@/features/animals/DetailPage";
import { ConditionsBoard } from "@/features/conditions/ConditionsBoard";
import { themOf } from "@/features/farewell/them";
import { formatRecordDate } from "@/features/health/format";
import { AppShell } from "@/features/shell/AppShell";
import { VetNames } from "@/features/vets/VetField";
import { getMessages } from "@/i18n";
import { getMyAnimal } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listConditions } from "@/server/conditions";
import { listMyVeterinarians } from "@/server/veterinarians";

export const metadata: Metadata = { title: getMessages().conditions.title, robots: { index: false } };

/** Lo que tiene, sus alergias y lo que ya pasó, cada cosa por separado. */
export default function ConditionsPage(props: PageProps<"/mis-mascotas/[id]/antecedentes">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<DetailLoading />}>
        <Conditions {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Conditions({ params }: PageProps<"/mis-mascotas/[id]/antecedentes">) {
  const { id } = await params;
  await requireUser(`/mis-mascotas/${id}/antecedentes`);
  const [animal, conditions, vets] = await Promise.all([getMyAnimal(id), listConditions(id), listMyVeterinarians()]);
  if (!animal || !animal.canEdit) notFound();

  return (
    <VetNames vets={vets}>
      <ConditionsBoard
        pet={{
          id: animal.id,
          name: animal.name,
          photoUrl: animal.photoUrl,
          speciesSlug: animal.speciesSlug,
          them: themOf(animal),
          vet: vets.find((vet) => vet.animalIds.includes(animal.id))?.name ?? null,
        }}
        conditions={conditions}
        alerts={animal.alerts}
        declaredOn={animal.noConditionsOn && formatRecordDate(animal.noConditionsOn, "day", "short")}
      />
    </VetNames>
  );
}
