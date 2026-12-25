import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { FormLoading } from "@/features/forms/FormLoading";
import { recordHealth } from "@/features/health/actions";
import { kindBySlug } from "@/features/health/form-state";
import { HealthForm } from "@/features/health/HealthForm";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";

const t = getMessages().health;

export const metadata: Metadata = {
  title: t.register,
  robots: { index: false },
};

/** Registrar vacuna, peso o nota (M-10 y selector M-09). */
export default function RegisterHealthPage(
  props: PageProps<"/mis-mascotas/[id]/registrar/[tipo]">,
) {
  return (
    <AppShell current="pets">
      <Suspense fallback={<FormLoading card />}>
        <Register {...props} />
      </Suspense>
    </AppShell>
  );
}

async function Register({
  params,
  searchParams,
}: PageProps<"/mis-mascotas/[id]/registrar/[tipo]">) {
  const [{ id, tipo }, { nombre }] = await Promise.all([params, searchParams]);
  const kind = Object.hasOwn(kindBySlug, tipo)
    ? kindBySlug[tipo as keyof typeof kindBySlug]
    : null;
  if (!kind) notFound();

  const user = await requireUser(`/mis-mascotas/${id}/registrar/${tipo}`);
  const [animal, timeZone] = await Promise.all([
    getMyAnimal(id),
    getMyTimeZone(user.id),
  ]);
  // Sin vínculo de tutor no se ofrece registrar; la base lo impediría de todos modos.
  if (!animal || !animal.canEdit) notFound();

  return (
    <HealthForm
      kind={kind}
      action={recordHealth.bind(null, animal.id, kind)}
      today={toIsoDate(todayIn(timeZone))}
      suggestions={
        t.vaccineSuggestions[animal.careGroup] ?? t.vaccineSuggestions.otros
      }
      // Desde un recordatorio ya se sabe cuál vacuna es.
      initialValues={kind === "vaccine" && typeof nombre === "string" ? { vaccineName: nombre.slice(0, 120) } : undefined}
      header={
        <ScreenBar
          back={{ href: `/mis-mascotas/${animal.id}`, label: t.backToProfile }}
        >
          {t.titles[kind](animal.name)}
        </ScreenBar>
      }
    />
  );
}
