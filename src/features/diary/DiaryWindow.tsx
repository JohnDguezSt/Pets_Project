"use client";

import { createContext, type ReactNode, use, useCallback, useEffect, useEffectEvent, useRef, useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, FormField, NoticeMotion, ToastArea, useToast } from "@/design-system/patterns";
import { Button, DatePicker, Textarea } from "@/design-system/primitives";
import { type Mood, NOTE_MAX, type Sign, signsFor } from "@/domain/diary/diary";
import { appendPhoto, useFormPhoto } from "@/features/animals/useFormPhoto";
import { Sheet } from "@/features/documents/Sheet";
import { formatDayMonth } from "@/features/treatments/format";
import { getMessages } from "@/i18n";
import { type DiaryInput, type DiarySaved, removeDiary, restoreDiary, saveDiary } from "./actions";
import styles from "./Diary.module.css";
import { type DiaryPet, DiaryScene } from "./DiaryScene";
import type { EntryView } from "./entry-view";
import { MoodPicker } from "./MoodPicker";

const t = getMessages().diary;

type Target = { entry: EntryView } | { mood: Mood } | { day: string } | null;
type Open = (target?: Target) => void;
const DiaryContext = createContext<Open | null>(null);

/** Abre la ventana del diario; null si en esta pantalla no se puede anotar. */
export const useDiary = () => use(DiaryContext);

/** La ventana de la pantalla visible, para el menú, que vive fuera de ella. */
let shown: { animalId: string; open: () => void } | null = null;
/** Si en esta pantalla se puede anotar en el diario de esa mascota, lo abre. */
export function openDiaryHere(animalId: string): boolean {
  if (shown?.animalId !== animalId) return false;
  shown.open();
  return true;
}

/** Lo que se va llenando, sin la foto, que se guarda en cuanto se elige. */
type Draft = Pick<DiaryInput, "mood" | "signs" | "note" | "day">;
const EMPTY: Draft = { mood: null, signs: [], note: "", day: null };

/** Cada vez que se abre: qué entrada es (null, una nueva) y con qué empieza. */
type Session = { key: number; entry: EntryView | null; first: Draft };

/**
 * «¿Cómo está hoy?» (maqueta aprobada el 28 dic 2026): un toque en una carita ya
 * queda guardado y lo demás es opcional. Al cerrar, de la forma que sea, se
 * guarda lo que se haya agregado; si algo falla, la ventana vuelve con todo.
 */
export function DiaryWindow({ pet, today, startOpen = false, children }: { pet: DiaryPet; today: string; startOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  const [session, setSession] = useState<Session>({ key: 0, entry: null, first: EMPTY });
  const [error, setError] = useState<string | null>(null);
  const [closing, startClosing] = useTransition();
  const { toast, notify } = useToast();

  /** Cada guardado espera al anterior: el primero crea la entrada y los demás la corrigen. */
  const queue = useRef<Promise<string | null>>(Promise.resolve(null));
  /** Lo último que la base tiene, para no guardar de más. */
  const known = useRef(JSON.stringify(EMPTY));
  /** Algo se guardó desde que se abrió. */
  const touched = useRef(false);

  const save = useCallback(
    async (draft: Draft, { photo, dropPhoto = false }: { photo?: FormData; dropPhoto?: boolean } = {}): Promise<DiarySaved> => {
      const mine = queue;
      const turn = mine.current.then(async (id) => {
        const result = await saveDiary({ animalId: pet.id, id, dropPhoto, ...draft }, photo).catch((): DiarySaved => ({ ok: false, message: t.errors.failed }));
        if (result.ok) {
          known.current = JSON.stringify({ ...draft, day: null });
          touched.current = true;
          setError(null);
        } else setError(result.message);
        return { id: result.ok ? result.id : id, result };
      });
      mine.current = turn.then(({ id }) => id);
      return (await turn).result;
    },
    [pet.id],
  );

  const openWindow = useCallback<Open>(
    (target = null) => {
      const entry = target && "entry" in target ? target.entry : null;
      const first: Draft = entry
        ? { mood: entry.mood, signs: entry.signs, note: entry.note ?? "", day: null }
        : { ...EMPTY, mood: target && "mood" in target ? target.mood : null, day: target && "day" in target && target.day !== today ? target.day : null };
      queue.current = Promise.resolve(entry?.id ?? null);
      known.current = JSON.stringify(entry ? first : EMPTY);
      touched.current = false;
      setError(null);
      setSession((last) => ({ key: last.key + 1, entry, first }));
      setOpen(true);
      if (!entry && first.mood) void save(first);
    },
    [save, today],
  );

  const openLatest = useEffectEvent(() => openWindow());
  useEffect(() => {
    const mine = { animalId: pet.id, open: () => openLatest() };
    shown = mine;
    return () => {
      if (shown === mine) shown = null;
    };
  }, [pet.id]);
  useEffect(() => {
    if (!startOpen) return;
    // Al recargar o volver, no debe abrirse otra vez.
    const url = new URL(window.location.href);
    url.searchParams.delete("anotar");
    window.history.replaceState(null, "", url);
  }, [startOpen]);

  const finish = async (draft: Draft) => {
    await queue.current;
    if (JSON.stringify(draft) !== known.current) {
      if (!draft.mood && draft.signs.length === 0 && !draft.note.trim() && !touched.current && !session.entry) return true;
      const result = await save(draft);
      if (!result.ok) return false;
    }
    if (touched.current) {
      touched.current = false;
      notify(t.saved);
    }
    return true;
  };

  const undo = (id: string) => async () => notify((await restoreDiary(pet.id, id).catch(() => t.errors.failed)) ?? t.restored);
  const remove = () =>
    startClosing(async () => {
      const id = await queue.current;
      const problem = id ? await removeDiary(id).catch(() => t.errors.failed) : null;
      if (problem) return setError(problem);
      touched.current = false;
      setOpen(false);
      if (id)
        notify(
          <>
            <span>{t.removed}</span>
            <UndoButton run={undo(id)} />
          </>,
        );
    });

  const { entry } = session;
  const past = (entry?.day ?? session.first.day ?? today) !== today;
  return (
    <DiaryContext value={openWindow}>
      {children}
      <DiarySheet
        key={session.key}
        pet={pet}
        today={today}
        open={open}
        title={(past ? t.askPast : t.askOf)(pet.name)}
        entry={entry}
        first={session.first}
        error={error}
        closing={closing}
        save={save}
        onDone={(draft) =>
          startClosing(async () => {
            if (await finish(draft)) setOpen(false);
          })
        }
        onClose={async (draft) => {
          // Al quitarla ya se cerró: no hay nada que guardar.
          if (!open) return;
          setOpen(false);
          if (!(await finish(draft))) setOpen(true);
        }}
        onRemove={remove}
      />
      <ToastArea toast={toast} />
    </DiaryContext>
  );
}

function UndoButton({ run }: { run: () => Promise<void> }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className={styles.undo} disabled={pending} onClick={() => start(run)}>
      {t.undo}
    </button>
  );
}

function DiarySheet({
  pet,
  today,
  open,
  title,
  entry,
  first,
  error,
  closing,
  save,
  onDone,
  onClose,
  onRemove,
}: {
  pet: DiaryPet;
  today: string;
  open: boolean;
  title: string;
  entry: EntryView | null;
  first: Draft;
  error: string | null;
  closing: boolean;
  save: (draft: Draft, options?: { photo?: FormData; dropPhoto?: boolean }) => Promise<DiarySaved>;
  onDone: (draft: Draft) => void;
  onClose: (draft: Draft) => void;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState(first);
  /** Lo que ya se guardó. Al cerrar se guarda lo demás; al irse a otra pantalla, no. */
  const [kept, setKept] = useState(first);
  const [writing, setWriting] = useState(first.note !== "");
  const [dating, setDating] = useState(false);
  const [photo, setPhoto] = useState<string | null>(entry?.photo ?? null);
  const [dropping, startDropping] = useTransition();
  const note = useRef<HTMLDivElement>(null);

  const picker = useFormPhoto({
    name: pet.name,
    previews: [],
    onPhoto: async (picked) => {
      const formData = new FormData();
      appendPhoto(formData, picked);
      const result = await save(draft, { photo: formData });
      URL.revokeObjectURL(picked.url);
      if (!result.ok) return result.message;
      setPhoto(result.photo);
      return null;
    },
  });

  const change = (part: Partial<Draft>) => setDraft((value) => ({ ...value, ...part }));
  const pickMood = (mood: Mood) => {
    if (mood === draft.mood) return;
    const next = { ...draft, mood };
    setDraft(next);
    void save(next).then(({ ok }) => ok && setKept(next));
  };
  const toggle = (sign: Sign) =>
    change({ signs: draft.signs.includes(sign) ? draft.signs.filter((item) => item !== sign) : [...draft.signs, sign] });
  const write = () => {
    setWriting(true);
    requestAnimationFrame(() => note.current?.querySelector("textarea")?.focus());
  };

  const when = entry?.when ?? (first.day ? formatDayMonth(first.day) : t.today);
  const something = draft.mood !== null || photo !== null || entry !== null;
  return (
    <Sheet
      open={open}
      wide
      title={title}
      scene={<DiaryScene pet={pet} shape="side" className={styles.sceneFill} />}
      sceneSmall={something}
      locked={closing}
      onClose={() => onClose(draft)}
    >
      <div data-unsaved={JSON.stringify(draft) !== JSON.stringify(kept) ? "closing-saves" : undefined} className={styles.form}>
        <div className={styles.when}>
          {dating ? (
            <div className="enter">
              <FormField id="diario-dia" label={t.dayLabel}>
                {(control) => (
                  <DatePicker {...control} max={today} today={today} defaultValue={entry?.day ?? first.day ?? today} onValueChange={(day) => change({ day: day || null })} />
                )}
              </FormField>
            </div>
          ) : (
            <button type="button" className={styles.day} aria-label={`${when}. ${t.changeDay}`} onClick={() => setDating(true)}>
              {when}
              <Icon name="chevronDown" />
            </button>
          )}
        </div>

        <MoodPicker label={title} face={pet.face} sex={pet.sex} value={draft.mood} onPick={pickMood} />
        {entry || error ? null : <p className={styles.hint}>{draft.mood ? t.savedRest : t.tapSaves}</p>}

        {something ? (
          <div className={`${styles.more} enter`}>
            <h3 className={styles.question}>{t.signsTitle}</h3>
            <div role="group" aria-label={t.signsTitle} className={styles.signs}>
              {/* Lo que ya se había marcado sigue, aunque hoy no se le ofrezca. */}
              {[...new Set([...signsFor(pet.careGroup), ...first.signs])].map((sign) => (
                <button key={sign} type="button" className={styles.sign} aria-pressed={draft.signs.includes(sign)} onClick={() => toggle(sign)}>
                  <Icon name="check" className={styles.tick} />
                  {t.signs[sign]}
                </button>
              ))}
              <button type="button" className={styles.sign} onClick={write}>
                {t.other}
              </button>
            </div>
          </div>
        ) : null}

        {photo ? (
          <div className={`${styles.photoRow} enter`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- ya viene a su medida */}
            <img src={photo} alt={t.photoAlt(when)} className={styles.photo} />
            <span className={styles.photoActions}>
              <Button variant="neutral" size="sm" aria-haspopup="dialog" loading={picker.opening} onClick={picker.choose}>
                {t.changePhoto}
              </Button>
              <Button
                variant="neutral"
                size="sm"
                loading={dropping}
                onClick={() =>
                  startDropping(async () => {
                    if ((await save(draft, { dropPhoto: true })).ok) setPhoto(null);
                  })
                }
              >
                {t.dropPhoto}
              </Button>
            </span>
          </div>
        ) : null}

        {writing ? (
          <div ref={note} className="enter">
            <FormField id="diario-nota" label={t.noteLabel}>
              {(control) => (
                <Textarea
                  {...control}
                  rows={3}
                  maxLength={NOTE_MAX}
                  placeholder={t.notePlaceholder}
                  value={draft.note}
                  onChange={(event) => change({ note: event.currentTarget.value })}
                />
              )}
            </FormField>
          </div>
        ) : null}

        {photo && writing ? null : (
          <div className={styles.extras}>
            {photo ? null : (
              <button type="button" className={styles.extra} aria-haspopup="dialog" aria-busy={picker.opening || undefined} disabled={picker.opening} onClick={picker.choose}>
                <span className={styles.round}>
                  <Icon name="camera" />
                </span>
                {t.photo}
              </button>
            )}
            {writing ? null : (
              <button type="button" className={styles.extra} onClick={write}>
                <span className={styles.round}>
                  <Icon name="pencil" />
                </span>
                {t.write}
              </button>
            )}
          </div>
        )}
        {picker.failed && !picker.opening ? <Alert tone="danger" announce="polite" title={getMessages().animalForm.page.photoUnreadable} /> : null}
        {error ? (
          <NoticeMotion>
            <Alert tone="danger" announce="polite" title={error} />
          </NoticeMotion>
        ) : null}

        <Button block loading={closing} loadingLabel={getMessages().health.saving} onClick={() => onDone(draft)}>
          {t.done}
        </Button>
        {something ? (
          <Button variant="ghost" block disabled={closing} onClick={onRemove}>
            {t.remove}
          </Button>
        ) : null}
        <p className={styles.hint}>{t.vet}</p>
      </div>
      {picker.element}
    </Sheet>
  );
}
