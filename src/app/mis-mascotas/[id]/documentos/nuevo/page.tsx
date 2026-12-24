import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayIn, toIsoDate } from "@/domain/animals/age";
import { ScreenBar } from "@/features/animals/ScreenBar";
import { DocumentForm } from "@/features/documents/DocumentForm";
import styles from "@/features/documents/Documents.module.css";
import { linkOptions, linkView, recordLink, treatmentLink } from "@/features/documents/links";
import { placeholderTitles } from "@/features/documents/views";
import { FormLoading } from "@/features/forms/FormLoading";
import { AppShell } from "@/features/shell/AppShell";
import { getMessages } from "@/i18n";
import { getMyAnimal, getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";
import { listHealthRecords } from "@/server/health";
import { listTreatments } from "@/server/treatments";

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
  const [animal, timeZone, documents, records, treatments, query] = await Promise.all([
    getMyAnimal(id),
    getMyTimeZone(user.id),
    listDocuments(id),
    listHealthRecords(id),
    listTreatments(id),
    searchParams,
  ]);
  if (!animal || !animal.canKeep) notFound();
  const today = toIsoDate(todayIn(timeZone));

  // «Adjuntar documento» desde un registro o tratamiento: ya viene elegido.
  const { registro, tratamiento } = query;
  const asked = typeof registro === "string" ? recordLink(registro) : typeof tratamiento === "string" ? treatmentLink(tratamiento) : "";
  const linkable = { records, treatments };
  const link = linkView(asked, linkable) ? asked : "";
  const origin = !link
    ? undefined
    : (`/mis-mascotas/${animal.id}/${registro ? `registros/${String(registro)}` : `tratamientos/${String(tratamiento)}`}` as const);

  return (
    <div className={styles.screen}>
      <ScreenBar
        back={
          origin
            ? { href: origin, label: getMessages().health.detail.backToRecord }
            : { href: `/mis-mascotas/${animal.id}?vista=documentos`, label: t.form.back }
        }
      >
        {t.form.title(animal.name)}
      </ScreenBar>
      <DocumentForm
        animalId={animal.id}
        name={animal.name}
        today={today}
        hasCard={documents.some((item) => item.kind === "vaccination_card")}
        initialKind={query.tipo === "cartilla" ? "vaccination_card" : link && registro ? "other" : "prescription"}
        links={linkOptions(linkable, link)}
        initialLink={link}
        origin={origin}
        placeholders={placeholderTitles(today)}
      />
    </div>
  );
}
