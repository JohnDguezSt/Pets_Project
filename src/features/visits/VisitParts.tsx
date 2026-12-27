"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Switch } from "@/design-system/primitives";
import { Block, ToastArea, useToast } from "@/design-system/patterns";
import { detailHead } from "@/features/animals/DetailPage";
import { DocumentCard } from "@/features/documents/DocumentCard";
import { DocumentViewer } from "@/features/documents/DocumentViewer";
import { Sheet } from "@/features/documents/Sheet";
import type { DocumentView } from "@/features/documents/views";
import { FormButton, FormLink } from "@/features/forms/FormShell";
import { recordNoteForVisit } from "@/features/health/actions";
import { EntryRow } from "@/features/health/EntryRow";
import { HealthForm } from "@/features/health/HealthForm";
import { kindIcons } from "@/features/health/kind-icons";
import { useVetWindow } from "@/features/vets/useVetWindow";
import { vetAction, VetCalls } from "@/features/vets/VetCalls";
import { vetIcon, type VetPet } from "@/features/vets/vet-view";
import { getMessages } from "@/i18n";
import type { Appointment } from "@/server/appointments";
import type { Veterinarian } from "@/server/veterinarians";
import { saveNotes, saveQuestions } from "./actions";
import { QuestionList } from "./QuestionList";
import { useVisitWindow } from "./useVisitWindow";
import { visitHref } from "./visit-view";
import styles from "./Visits.module.css";

type VisitProps = { visit: Appointment; petName: string; today: string; vets: readonly Veterinarian[] };

/** Botones del panel de una cita pendiente: su calendario, cambiarla o quitarla. */
export function VisitActions({ visit, petName, today, vets }: VisitProps) {
  const t = getMessages().visits.page;
  const router = useRouter();
  const { toast, notify } = useToast();
  const { change, cancel, tell, element } = useVisitWindow({ today, vets, notify, onCancelled: () => router.push("/agenda?aviso=cita") });
  const past = visit.date < today;
  return (
    <>
      {past ? null : (
        <FormLink look="solid" href={`${visitHref(visit)}/calendario`} download>
          <Icon name="calendarPlus" />
          {t.calendar}
        </FormLink>
      )}
      {visit.date <= today ? (
        <FormButton look={past ? "solid" : "outline"} aria-haspopup="dialog" onClick={() => tell(visit, petName)}>
          <Icon name="check" />
          {past ? t.howWasIt : t.went}
        </FormButton>
      ) : null}
      <div className={styles.actions}>
        <FormButton look="outline" aria-haspopup="dialog" onClick={() => change(visit, petName)}>
          {t.change}
        </FormButton>
        <FormButton look="outline" aria-haspopup="dialog" onClick={() => cancel(visit, petName)}>
          {past ? t.missed : t.cancel}
        </FormButton>
      </div>
      {element}
      <ToastArea toast={toast} />
    </>
  );
}

/** Las preguntas de la cita: cada cambio se guarda solo. */
export function VisitQuestions({ visit }: { visit: Appointment }) {
  const t = getMessages().visits;
  const [questions, setQuestions] = useState<readonly string[]>(visit.questions);
  const [, run] = useTransition();
  const { toast, notify } = useToast();
  /** La lista más reciente, aunque aún no se haya pintado. */
  const latest = useRef(questions);
  const show = (next: readonly string[]) => {
    latest.current = next;
    setQuestions(next);
  };
  const change = (update: (list: readonly string[]) => string[]) => {
    const before = latest.current;
    const next = update(before);
    show(next);
    run(async () => {
      const result = await saveQuestions(visit.id, next).catch(() => ({ ok: false as const, message: t.errors.unexpected }));
      if (result.ok) return;
      show(before);
      notify(result.message);
    });
  };
  return (
    <Block tone="tint">
      <div className={detailHead}>
        <h2>{t.questions.title}</h2>
        <p>{t.questions.hint}</p>
      </div>
      {visit.status === "scheduled" ? (
        <QuestionList questions={questions} onChange={change} />
      ) : visit.questions.length > 0 ? (
        <ol role="list" className={styles.questionList}>
          {visit.questions.map((question, index) => (
            <li key={index} className={styles.question}>
              <span className={styles.number} aria-hidden="true">
                {index + 1}
              </span>
              <span className={styles.questionText}>{question}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.muted}>{t.questions.none}</p>
      )}
      <ToastArea toast={toast} />
    </Block>
  );
}

export type VisitNote = { id: string; date: string; text: string };

/** «Lo que has anotado»: qué notas van en la ficha. Cada cambio se guarda solo. */
export function VisitNotes({ visit, petName, today, notes }: { visit: Appointment; petName: string; today: string; notes: readonly VisitNote[] }) {
  const t = getMessages().visits;
  const [chosen, setChosen] = useState<readonly string[]>(visit.noteIds);
  /** Lo más reciente, aunque aún no se haya pintado. */
  const latest = useRef(chosen);
  const [, run] = useTransition();
  const { toast, notify } = useToast();
  const [writing, setWriting] = useState(false);
  /** Al guardar una nota llega otra a la lista: la ventana se cierra y vuelve a empezar vacía. */
  const [known, setKnown] = useState(notes.length);
  if (known !== notes.length) {
    setKnown(notes.length);
    setWriting(false);
  }
  const show = (next: readonly string[]) => {
    latest.current = next;
    setChosen(next);
  };
  const toggle = (id: string, include: boolean) => {
    const before = latest.current;
    // Las que ya no están (se anularon) no se vuelven a mandar.
    const next = notes.map((note) => note.id).filter((item) => (item === id ? include : before.includes(item)));
    show(next);
    run(async () => {
      const result = await saveNotes(visit.id, next).catch(() => ({ ok: false as const, message: t.errors.unexpected }));
      if (result.ok) return;
      show(before);
      notify(result.message);
    });
  };
  return (
    <Block tone="cool">
      <div className={detailHead}>
        <h2>{t.notes.title}</h2>
        {notes.length > 0 ? <p>{t.notes.hint}</p> : null}
      </div>
      {notes.length > 0 ? (
        <ul role="list" className={styles.notes}>
          {notes.map((note) => (
            <li key={note.id}>
              <Switch label={note.text} hint={note.date} checked={chosen.includes(note.id)} onCheckedChange={(checked) => toggle(note.id, checked)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>{t.notes.empty}</p>
      )}
      <button type="button" className={vetAction} aria-haspopup="dialog" onClick={() => setWriting(true)}>
        <Icon name="plus" />
        {notes.length > 0 ? t.notes.more : t.notes.add}
      </button>
      <Sheet open={writing} wide kicker={getMessages().health.titles.note} title={petName} icon={kindIcons.note} onClose={() => setWriting(false)}>
        <HealthForm key={known} kind="note" action={recordNoteForVisit.bind(null, visit.animalId, visit.id)} today={today} cancel={() => setWriting(false)} />
      </Sheet>
      <ToastArea toast={toast} />
    </Block>
  );
}

/** Con quién es y dónde está, con su teléfono y el mapa a un toque. */
export function VisitPlace({ visit, petName, today, vets, vet, pets }: VisitProps & { vet: Veterinarian | null; pets: readonly VetPet[] }) {
  const t = getMessages().visits.page;
  const { toast, notify } = useToast();
  const vetWindow = useVetWindow(pets);
  const visitWindow = useVisitWindow({ today, vets, notify });
  const name = vet?.name ?? visit.veterinarian;
  const lines = [vet?.clinic, vet?.address, vet?.hours].filter(Boolean);
  const reachable = vet?.phone || vet?.address;
  return (
    <Block tone="accent" title={t.where} id="visit-place">
      {name ? (
        <>
          <div className={styles.vet}>
            <span className={styles.vetIcon} aria-hidden="true">
              <Icon name={vet ? vetIcon(vet) : "stethoscope"} />
            </span>
            <p className={styles.vetText}>
              <b className={styles.vetName}>{name}</b>
              {lines.map((line) => (
                <span key={line}>{line}</span>
              ))}
              {reachable ? null : <span>{t.unknownVet}</span>}
            </p>
          </div>
          {vet && reachable ? (
            <VetCalls vet={vet} />
          ) : (
            <button type="button" className={vetAction} aria-haspopup="dialog" onClick={() => (vet ? vetWindow.edit(vet) : vetWindow.add([], name))}>
              <Icon name="plus" />
              {t.completeVet}
            </button>
          )}
        </>
      ) : (
        <>
          <p>{t.noVet}</p>
          {visit.status === "scheduled" ? (
            <button type="button" className={vetAction} aria-haspopup="dialog" onClick={() => visitWindow.change(visit, petName)}>
              <Icon name="plus" />
              {getMessages().vets.add}
            </button>
          ) : null}
        </>
      )}
      {vetWindow.element}
      {visitWindow.element}
      <ToastArea toast={toast} />
    </Block>
  );
}

/** Lo que conviene tener a la mano en la consulta. */
export function VisitBring({
  animalId,
  visitId,
  petName,
  cardSheets,
  prescription,
  canEdit,
}: {
  animalId: string;
  visitId: string;
  petName: string;
  /** Hojas de su cartilla. */
  cardSheets: number;
  /** Su receta más reciente. */
  prescription: DocumentView | null;
  canEdit: boolean;
}) {
  const t = getMessages().visits.page;
  const [open, setOpen] = useState(false);
  const lead = (icon: "filePdf" | "bookOpen") => (
    <span className={styles.rowIcon} aria-hidden="true">
      <Icon name={icon} />
    </span>
  );
  return (
    <Block title={t.bring} id="visit-bring">
      <ul role="list" className={styles.rows}>
        <li>
          <EntryRow href={`/mis-mascotas/${animalId}/ficha?cita=${visitId}`} compact lead={lead("filePdf")} title={t.report}>
            {t.reportText}
          </EntryRow>
        </li>
        <li>
          <EntryRow href={`/mis-mascotas/${animalId}/cartilla`} compact lead={lead("bookOpen")} title={t.card}>
            {cardSheets > 0 ? t.cardSheets(cardSheets) : t.cardEmpty}
          </EntryRow>
        </li>
        {prescription ? (
          <li>
            <DocumentCard item={prescription} hideLink onOpen={() => setOpen(true)} />
          </li>
        ) : null}
      </ul>
      <DocumentViewer animalId={animalId} petName={petName} document={open ? prescription : null} canEdit={canEdit} onClose={() => setOpen(false)} />
    </Block>
  );
}
