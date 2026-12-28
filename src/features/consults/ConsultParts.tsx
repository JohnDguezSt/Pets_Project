"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Block, ToastArea, useToast } from "@/design-system/patterns";
import { detailHead } from "@/features/animals/DetailPage";
import { DocumentCard } from "@/features/documents/DocumentCard";
import { DocumentViewer } from "@/features/documents/DocumentViewer";
import { Sheet } from "@/features/documents/Sheet";
import type { DocumentView } from "@/features/documents/views";
import { FormButton } from "@/features/forms/FormShell";
import { type ConditionPet, useConditionWindow } from "@/features/conditions/useConditionWindow";
import { voidHealthHere } from "@/features/health/actions";
import { EntryRow } from "@/features/health/EntryRow";
import { VoidDialog } from "@/features/health/VoidDialog";
import { getMessages } from "@/i18n";
import type { Veterinarian } from "@/server/veterinarians";
import { ConsultForm, type ConsultValues } from "./ConsultForm";
import styles from "./Consults.module.css";

type Correctable = { animalId: string; consultId: string; petName: string; values: ConsultValues; vets: readonly Veterinarian[] };

/** La ventana para corregir una consulta y cómo abrirla. */
function useCorrection({ animalId, consultId, petName, values, vets }: Correctable) {
  const t = getMessages().consults;
  const { toast, notify } = useToast();
  const [open, setOpen] = useState(false);
  /** Cambia en cada apertura: el formulario empieza con lo guardado. */
  const [session, setSession] = useState(0);
  return {
    correct: () => {
      setSession((value) => value + 1);
      setOpen(true);
    },
    element: (
      <>
        <Sheet open={open} wide kicker={petName} title={t.correctTitle} icon="pencil" onClose={() => setOpen(false)}>
          <ConsultForm
            key={session}
            target={{ animalId, consultId }}
            values={values}
            vets={vets}
            cancel={() => setOpen(false)}
            onSaved={() => {
              setOpen(false);
              notify(t.corrected);
            }}
          />
        </Sheet>
        <ToastArea toast={toast} />
      </>
    ),
  };
}

/** Corregir y anular, en el panel. */
export function ConsultActions(props: Correctable) {
  const t = getMessages().health.detail;
  const { correct, element } = useCorrection(props);
  const [voiding, setVoiding] = useState(false);
  return (
    <>
      <div className={styles.actions}>
        <FormButton look="outline" aria-haspopup="dialog" onClick={correct}>
          {t.correct}
        </FormButton>
        <FormButton look="outline" aria-haspopup="dialog" onClick={() => setVoiding(true)}>
          {t.void}
        </FormButton>
      </div>
      {element}
      <VoidDialog kind="visit" action={voidHealthHere.bind(null, props.consultId)} open={voiding} onClose={() => setVoiding(false)} />
    </>
  );
}

/** Sin indicaciones: invita a agregarlas. */
export function AddInstructions(props: Correctable) {
  const { correct, element } = useCorrection(props);
  return (
    <>
      <button type="button" className={styles.add} aria-haspopup="dialog" onClick={correct}>
        <Icon name="pencil" />
        {getMessages().consults.addInstructions}
      </button>
      {element}
    </>
  );
}

export type ConsultLink = { href: string; icon: IconName; title: string; text: string };

/** Lo que salió de la consulta: peso, tratamientos, vacunas, próxima cita y documentos. */
export function ConsultLinks({
  animalId,
  petName,
  links,
  documents,
  canEdit,
}: {
  animalId: string;
  petName: string;
  links: readonly ConsultLink[];
  documents: readonly DocumentView[];
  canEdit: boolean;
}) {
  const t = getMessages().consults;
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <Block tone="accent" title={t.from} id="consult-links">
      {links.length + documents.length > 0 ? (
        <ul role="list" className={styles.rows}>
          {links.map((link) => (
            <li key={`${link.href} ${link.title}`}>
              <EntryRow
                href={link.href}
                compact
                lead={
                  <span className={styles.rowIcon} aria-hidden="true">
                    <Icon name={link.icon} />
                  </span>
                }
                title={link.title}
              >
                {link.text}
              </EntryRow>
            </li>
          ))}
          {documents.map((item) => (
            <li key={item.id}>
              <DocumentCard item={item} hideLink onOpen={() => setOpenId(item.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>{t.fromEmpty}</p>
      )}
      <DocumentViewer
        animalId={animalId}
        petName={petName}
        document={documents.find((item) => item.id === openId) ?? null}
        canEdit={canEdit}
        onClose={() => setOpenId(null)}
      />
    </Block>
  );
}

/** «¿Qué sigue?»: cada cosa abre su formulario y queda unida a la consulta. */
export function ConsultNext({ pet, consultId, documents }: { pet: ConditionPet; consultId: string; documents: boolean }) {
  const t = getMessages().consults.next;
  const base = `/mis-mascotas/${pet.id}`;
  const conditions = useConditionWindow(pet);
  const item = (icon: IconName, label: string, href: string): ReactNode => (
    <li>
      <Link href={href} className={styles.next}>
        <span className={styles.nextIcon} aria-hidden="true">
          <Icon name={icon} />
        </span>
        {label}
      </Link>
    </li>
  );
  return (
    <Block tone="cool">
      <div className={detailHead}>
        <h2>{t.title}</h2>
        <p>{t.text}</p>
      </div>
      <ul role="list" className={styles.nextList}>
        {item("pill", t.treatment, `${base}/registrar/tratamiento?consulta=${consultId}`)}
        {item("syringe", t.vaccine, `${base}/registrar/vacuna?consulta=${consultId}`)}
        {documents ? item("fileText", t.document, `${base}/documentos/nuevo?registro=${consultId}`) : null}
        {item("calendarPlus", t.appointment, `${base}/registrar/cita?consulta=${consultId}`)}
        <li>
          <button type="button" className={styles.next} aria-haspopup="dialog" onClick={() => conditions.add("condition")}>
            <span className={styles.nextIcon} aria-hidden="true">
              <Icon name="firstAid" />
            </span>
            {t.condition}
          </button>
        </li>
      </ul>
      {conditions.element}
    </Block>
  );
}
