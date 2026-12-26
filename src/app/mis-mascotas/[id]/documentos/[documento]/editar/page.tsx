import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { DocumentForm } from "@/features/documents/DocumentForm";
import { WindowPage } from "@/features/documents/Sheet";
import { linkOptions, linkValue } from "@/features/documents/links";
import { placeholderTitles, sheetViews } from "@/features/documents/views";
import { FormLoading } from "@/features/forms/FormLoading";
import { AppShell } from "@/features/shell/AppShell";
import { VetNames } from "@/features/vets/VetField";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";
import { listHealthRecords } from "@/server/health";
import { listTreatments } from "@/server/treatments";
import { listMyVeterinarians } from "@/server/veterinarians";

const t = getMessages().documents;

export const metadata: Metadata = { title: t.form.editTitle, robots: { index: false } };

/** Editar los datos y las hojas de un documento guardado. */
export default function EditDocumentPage(props: PageProps<"/mis-mascotas/[id]/documentos/[documento]/editar">) {
  return (
    <AppShell current="pets">
      <Suspense fallback={<FormLoading />}>
        <EditDocument {...props} />
      </Suspense>
    </AppShell>
  );
}

async function EditDocument({ params }: PageProps<"/mis-mascotas/[id]/documentos/[documento]/editar">) {
  const { id, documento } = await params;
  const user = await requireUser(`/mis-mascotas/${id}/documentos/${documento}/editar`);
  const [animal, timeZone, documents, records, treatments] = await Promise.all([
    getMyAnimal(id),
    getMyTimeZone(user.id),
    listDocuments(id),
    listHealthRecords(id),
    listTreatments(id),
  ]);
  const document = documents.find((item) => item.id === documento);
  if (!animal || !animal.canKeep || !document) notFound();
  const today = toIsoDate(todayIn(timeZone));

  const back = `/mis-mascotas/${animal.id}?vista=documentos`;
  return (
    <VetNames vets={await listMyVeterinarians()}>
      <WindowPage kicker={animal.name} title={t.form.editTitle} icon="fileText" back={{ href: back, label: t.form.back }}>
        <DocumentForm
          // Next conserva la pantalla: tras guardar, vuelve a empezar con lo nuevo.
          key={document.updatedAt}
          animalId={animal.id}
          name={animal.name}
          today={today}
          hasCard={documents.some((item) => item.kind === "vaccination_card")}
          initialKind={document.kind}
          placeholders={placeholderTitles(today)}
          links={linkOptions({ records, treatments }, linkValue(document))}
          initialLink={linkValue(document)}
          document={{
            id: document.id,
            title: document.title ?? "",
            issuedOn: document.issuedOn ?? "",
            provider: document.provider ?? "",
            sheets: sheetViews(document),
          }}
          cancel={back}
        />
      </WindowPage>
    </VetNames>
  );
}
