import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { DocumentForm } from "@/features/documents/DocumentForm";
import styles from "@/features/documents/Documents.module.css";
import { placeholderTitles, sheetViews } from "@/features/documents/views";
import { FormLoading } from "@/features/forms/FormLoading";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";

const t = getMessages().documents;

export const metadata: Metadata = { title: t.form.editTitle, robots: { index: false } };

/** Editar los datos y las hojas de un documento guardado. */
export default function EditDocumentPage(props: PageProps<"/mis-mascotas/[id]/documentos/[documento]/editar">) {
  return (
    <AppShell current="pets">
      <Suspense fallback={<FormLoading card />}>
        <EditDocument {...props} />
      </Suspense>
    </AppShell>
  );
}

async function EditDocument({ params }: PageProps<"/mis-mascotas/[id]/documentos/[documento]/editar">) {
  const { id, documento } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/documentos/${documento}/editar`);
  const [animal, timeZone, documents] = await Promise.all([getMyAnimal(id), getMyTimeZone(user.id), listDocuments(id)]);
  const document = documents.find((item) => item.id === documento);
  if (!animal || !animal.canEdit || !document) notFound();
  const today = toIsoDate(todayIn(timeZone));

  return (
    <div className={styles.screen}>
      <ScreenBar back={{ href: `/mis-mascotas/${animal.id}?vista=documentos`, label: t.form.back }}>{t.form.editTitle}</ScreenBar>
      <DocumentForm
        // Next conserva la pantalla: tras guardar, vuelve a empezar con lo nuevo.
        key={document.updatedAt}
        animalId={animal.id}
        name={animal.name}
        today={today}
        hasCard={documents.some((item) => item.kind === "vaccination_card")}
        initialKind={document.kind}
        placeholders={placeholderTitles(today)}
        document={{
          id: document.id,
          title: document.title ?? "",
          issuedOn: document.issuedOn ?? "",
          provider: document.provider ?? "",
          sheets: sheetViews(document),
        }}
      />
    </div>
  );
}
