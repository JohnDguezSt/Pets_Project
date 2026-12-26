import type { Metadata } from "next";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { RememberForm } from "@/features/farewell/RememberForm";
import { PageFormLoading } from "@/features/forms/FormLoading";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyTimeZone, getSpeciesCatalog } from "@/server/animals";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = { title: getMessages().farewell.remember.title, robots: { index: false } };

/** Guardar el recuerdo de alguien que falleció sin haber estado en la app. */
export default function RememberPage() {
  return (
    <AppShell current="pets" calm form>
      <Suspense fallback={<PageFormLoading />}>
        <Remember />
      </Suspense>
    </AppShell>
  );
}

async function Remember() {
  const user = await requireUser("/mis-mascotas/anteriores/agregar");
  const [catalog, timeZone] = await Promise.all([getSpeciesCatalog(), getMyTimeZone(user.id)]);
  return <RememberForm catalog={catalog} today={toIsoDate(todayIn(timeZone))} />;
}
