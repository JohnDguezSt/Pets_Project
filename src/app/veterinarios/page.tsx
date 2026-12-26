import type { Metadata } from "next";
import { Suspense } from "react";
import { appear } from "@/design-system/patterns";
import { AppShell } from "@/features/shell/AppShell";
import { vetPets } from "@/features/vets/vet-view";
import { VetsBoard, VetsLoading } from "@/features/vets/VetsBoard";
import { getMessages } from "@/i18n";
import { listMyAnimals } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listMyVeterinarians } from "@/server/veterinarians";

const t = getMessages().vets;

export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** Los veterinarios que guardó la persona. Se llega desde el perfil de una mascota (`?mascota=`) o desde la Agenda. */
export default function VeterinariansPage(props: PageProps<"/veterinarios">) {
  return (
    <AppShell current="pets" tabBar>
      <Suspense fallback={<VetsLoading />}>
        <Veterinarians {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Veterinarians({ searchParams }: PageProps<"/veterinarios">) {
  await requireUser("/veterinarios");
  const [vets, animals, { mascota }] = await Promise.all([listMyVeterinarians(), listMyAnimals(), searchParams]);
  const from = animals.find((animal) => animal.id === mascota);
  return (
    <div className={appear}>
      <VetsBoard
        vets={vets}
        pets={vetPets(animals)}
        back={from ? { href: `/mis-mascotas/${from.id}`, label: t.backToPet(from.name) } : { href: "/agenda", label: t.backToAgenda }}
      />
    </div>
  );
}
