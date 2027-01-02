import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { suggestCare } from "@/domain/care/suggest";
import { DetailLoading } from "@/features/animals/DetailPage";
import { carePet } from "@/features/care/care-pet";
import { ConditionsBoard } from "@/features/conditions/ConditionsBoard";
import { themOf } from "@/features/farewell/them";
import { diaryPet } from "@/features/diary/diary-pet";
import { formatRecordDate } from "@/features/health/format";
import { HomeSky } from "@/features/home/HomeSky";
import { SkyClock } from "@/features/home/SkyClock";
import { AppShell } from "@/features/shell/AppShell";
import { VetNames } from "@/features/vets/VetField";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { getCareState } from "@/server/care";
import { listConditions } from "@/server/conditions";
import { listHealthRecords } from "@/server/health";
import { listMyVeterinarians } from "@/server/veterinarians";

export const metadata: Metadata = { title: getMessages().conditions.title, robots: { index: false } };

/** Lo que tiene, sus alergias y lo que ya pasó, cada cosa por separado. */
export default function ConditionsPage(props: PageProps<"/mis-mascotas/[id]/antecedentes">) {
  return (
    <AppShell
      current="pets"
      tabBar
      backdrop={
        <>
          <HomeSky place="health" />
          <SkyClock />
        </>
      }
    >
      <Suspense fallback={<DetailLoading />}>
        <Conditions {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Conditions({ params }: PageProps<"/mis-mascotas/[id]/antecedentes">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/antecedentes`);
  const [animal, conditions, vets, records, timeZone, care] = await Promise.all([
    getMyAnimal(id),
    listConditions(id),
    listMyVeterinarians(),
    listHealthRecords(id),
    getMyTimeZone(user.id),
    getMyTimeZone(user.id).then((zone) => getCareState(id, zone)),
  ]);
  if (!animal || !animal.canEdit) notFound();

  return (
    <VetNames vets={vets}>
      <ConditionsBoard
        looks={diaryPet(animal)}
        pet={{
          id: animal.id,
          name: animal.name,
          photoUrl: animal.photoUrl,
          speciesSlug: animal.speciesSlug,
          them: themOf(animal),
          vet: vets.find((vet) => vet.animalIds.includes(animal.id))?.name ?? null,
        }}
        conditions={conditions}
        toAsk={care ? suggestCare(carePet(animal, records, conditions), care, toIsoDate(todayIn(timeZone))).ask.length : 0}
        alerts={animal.alerts}
        declaredOn={animal.noConditionsOn && formatRecordDate(animal.noConditionsOn, "day", "short")}
      />
    </VetNames>
  );
}
