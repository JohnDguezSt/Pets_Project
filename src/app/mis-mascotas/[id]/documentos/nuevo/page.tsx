import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { DocumentForm } from "@/features/documents/DocumentForm";
import styles from "@/features/documents/Documents.module.css";
import { placeholderTitles } from "@/features/documents/views";
import { FormLoading } from "@/features/forms/FormLoading";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";

const t = getMessages().documents;

export const metadata: Metadata = { title: t.add, robots: { index: false } };

/** Agregar un documento: sus hojas, qué es y sus datos (maqueta del hito 4). */
export default function NewDocumentPage(props: PageProps<"/mis-mascotas/[id]/documentos/nuevo">) {
  return (
    <AppShell current="pets">
      <Suspense fallback={<FormLoading card />}>
        <NewDocument {...props} />
      </Suspense>
    </AppShell>
  );
}

async function NewDocument({ params, searchParams }: PageProps<"/mis-mascotas/[id]/documentos/nuevo">) {
  const { id } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/documentos/nuevo`);
  const [animal, timeZone, documents, query] = await Promise.all([
    getMyAnimal(id),
    getMyTimeZone(user.id),
    listDocuments(id),
    searchParams,
  ]);
  if (!animal || !animal.canEdit) notFound();
  const today = toIsoDate(todayIn(timeZone));

  return (
    <div className={styles.screen}>
      <ScreenBar back={{ href: `/mis-mascotas/${animal.id}?vista=documentos`, label: t.form.back }}>
        {t.form.title(animal.name)}
      </ScreenBar>
      <DocumentForm
        animalId={animal.id}
        name={animal.name}
        today={today}
        hasCard={documents.some((item) => item.kind === "vaccination_card")}
        initialKind={query.tipo === "cartilla" ? "vaccination_card" : "prescription"}
        placeholders={placeholderTitles(today)}
      />
    </div>
  );
}
