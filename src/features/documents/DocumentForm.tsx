"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, startTransition, useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Alert, FormField } from "@/design-system/patterns";
import { Button, Input, RadioGroup, Select, type SelectItem } from "@/design-system/primitives";
import {
  DOCUMENT_KINDS,
  type DocumentKind,
  formatBytes,
  looksLikePdf,
  MAX_PDF_BYTES,
  MAX_SHEETS,
  TITLE_MAX,
} from "@/domain/documents/documents";
import { OptionalLabel } from "@/features/animals/KindFields";
import { encode, openPhoto, rotatePhoto } from "@/features/animals/reduce-photo";
import { Boxes } from "@/features/forms/Boxes";
import { Extras } from "@/features/forms/Extras";
import phrase from "@/features/forms/Phrase.module.css";
import { DayPanel, dayWords, VetPanel } from "@/features/forms/BoxPanels";
import { useFocusResult } from "@/features/forms/useFocusResult";
import menu from "@/features/health/RegisterMenu.module.css";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import { type DocumentField, saveDocument, updateDocument, uploadDocumentSheet } from "./actions";
import { cleanPdf } from "./clean-pdf";
import styles from "./Documents.module.css";
import { takePendingFiles } from "./pending-files";
import { SheetFoot } from "./Sheet";
import { DropZone, SourceOptions } from "./SourceOptions";
import type { SheetView } from "./views";

const kindIcons = { vaccination_card: "syringe", prescription: "pill", study: "microscope", other: "fileText" } as const satisfies Record<DocumentKind, IconName>;

type Item = {
  key: string;
  isPdf: boolean;
  /** Miniatura (dirección de la app o de la memoria). */
  image: string | null;
  size: string | null;
  /** Lista para subirse; null mientras se prepara o si ya estaba guardada. */
  blob: Blob | null;
  /** Ya está en el documento. */
  saved: boolean;
  /** Identificador en Storage: de las guardadas y de las que ya se subieron. */
  sheetId: string | null;
  /** Lo que se debe saber antes de guardarla (datos ocultos, adjuntos). */
  note: string | null;
};

type DocumentFormProps = {
  animalId: string;
  name: string;
  /** Hoy en la zona de la persona (AAAA-MM-DD). */
  today: string;
  hasCard: boolean;
  initialKind: DocumentKind;
  /** Nombres que propone la app con la fecha de hoy, por tipo. */
  placeholders: Record<DocumentKind, string>;
  /** Registros y tratamientos con los que se puede relacionar; vacío si no hay ninguno. */
  links: SelectItem[];
  /** El que ya viene elegido. */
  initialLink: string;
  /** Se llegó desde ese registro: al guardar se regresa a él. */
  origin?: string;
  /** Se llegó desde la pantalla Cartilla: sus hojas regresan ahí. */
  fromCard?: boolean;
  onSaved?: () => void;
  /** Es del registro que se está viendo en la ventana: al guardar no cambia de pantalla. */
  stays?: boolean;
  /** Está en una ventana que muestra otra cosa: tampoco se ve su botón. */
  hidden?: boolean;
  /** «Editar datos» de un documento guardado. */
  document?: { id: string; title: string; issuedOn: string; provider: string; sheets: SheetView[] };
};

type Problem = { status: "error"; message: string; fieldErrors?: Partial<Record<DocumentField, string>> };

const NO_PROBLEM = { status: "idle" } as const;

/** Convierte el archivo elegido en una hoja lista para subir, o en el mensaje que explica por qué no se puede. */
async function prepare(file: File): Promise<Pick<Item, "isPdf" | "image" | "size" | "blob" | "note"> | string> {
  const t = getMessages().documents.form;
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  if (looksLikePdf(head)) {
    const result = await cleanPdf(file);
    if (result.blob.size > MAX_PDF_BYTES) return t.pdfTooLarge(file.name, formatBytes(result.blob.size));
    const note =
      result.status === "intact" ? t.keepsData(file.name) : result.droppedAttachments ? t.attachments(file.name) : null;
    return { isPdf: true, image: null, size: formatBytes(result.blob.size), blob: result.blob, note };
  }
  const photo = await openPhoto(file);
  if (!photo) return t.unreadable(file.name);
  URL.revokeObjectURL(photo.url);
  const blob = await encode(photo.canvas);
  if (!blob) return t.unreadable(file.name);
  return { isPdf: false, image: URL.createObjectURL(blob), size: null, blob, note: null };
}

type Fresh = { file: File; item: Item };

let nextKey = 0;

/** Una hoja que todavía se está preparando. */
function freshItem(file: File): Fresh {
  nextKey += 1;
  return {
    file,
    item: { key: `nueva-${nextKey}`, isPdf: false, image: null, size: null, blob: null, saved: false, sheetId: null, note: null },
  };
}

/**
 * Agregar o editar un documento: sus hojas, qué es y sus
 * datos. Next conserva montada la pantalla entre visitas: al llegar con hojas
 * nuevas, o después de guardar, el formulario empieza de cero.
 */
export function DocumentForm(props: DocumentFormProps) {
  const [session, setSession] = useState<{ id: number; files: File[] }>({ id: 0, files: [] });
  const saved = useRef(false);
  // Antes de pintar, para que no se vea lo anterior ni un instante.
  useLayoutEffect(() => {
    const files = props.document ? [] : takePendingFiles();
    if (files.length > 0) queueMicrotask(() => setSession(({ id }) => ({ id: id + 1, files })));
    return () => {
      if (!saved.current) return;
      saved.current = false;
      setSession(({ id }) => ({ id: id + 1, files: [] }));
    };
  }, [props.document]);
  return (
    <Fields
      key={session.id}
      {...props}
      files={session.files}
      markSaved={() => {
        saved.current = true;
      }}
    />
  );
}

function Fields({
  animalId,
  name,
  today,
  hasCard,
  initialKind,
  placeholders,
  links,
  initialLink,
  origin,
  fromCard = false,
  onSaved,
  stays = false,
  hidden = false,
  document,
  files: chosen,
  markSaved,
}: DocumentFormProps & {
  /** Hojas que se eligieron en el perfil. */
  files: File[];
  markSaved: () => void;
}) {
  const t = getMessages().documents;
  const uid = useId();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [arriving] = useState(() => chosen.slice(0, MAX_SHEETS).map(freshItem));
  const [items, setItems] = useState<Item[]>(() => [
    ...(document?.sheets ?? []).map((sheet) => ({
      key: sheet.id,
      isPdf: sheet.isPdf,
      image: sheet.thumbnail,
      size: sheet.size,
      blob: null,
      saved: true,
      sheetId: sheet.id,
      note: null,
    })),
    ...arriving.map(({ item }) => item),
  ]);
  const [kind, setKind] = useState<DocumentKind>(initialKind);
  const [issuedOn, setIssuedOn] = useState(document ? document.issuedOn : today);
  const [provider, setProvider] = useState(document?.provider ?? "");
  const [adding, setAdding] = useState(false);
  /** Hoja abierta para girarla, cambiarla o quitarla. */
  const [touched, setTouched] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [notices, setNotices] = useState<string[]>(chosen.length > MAX_SHEETS ? [t.form.over(MAX_SHEETS)] : []);
  const [problem, setProblem] = useState<Problem | typeof NO_PROBLEM>(NO_PROBLEM);
  const [saving, setSaving] = useState<{ n: number; total: number } | null>(null);
  useFocusResult(formRef, problem);

  const patch = (key: string, change: Partial<Item>) =>
    setItems((list) => list.map((item) => (item.key === key ? { ...item, ...change } : item)));

  /** Prepara las hojas una por una, para no llenar la memoria del teléfono. */
  const process = async (fresh: Fresh[], over?: Item) => {
    for (const { file, item } of fresh) {
      const ready = await prepare(file).catch(() => t.form.unreadable(file.name));
      if (typeof ready !== "string") {
        patch(item.key, ready);
        continue;
      }
      setNotices((list) => [...list, ready]);
      // La que no se pudo leer sale; si iba a reemplazar a otra, esa regresa.
      setItems((list) => list.flatMap((entry) => (entry.key !== item.key ? [entry] : over ? [over] : [])));
    }
  };

  /** Agrega los archivos; con `over`, el primero toma el lugar de esa hoja. */
  const receive = (files: File[], over?: Item) => {
    const room = over ? 1 : MAX_SHEETS - items.length;
    const fresh = files.slice(0, room).map(freshItem);
    const added = fresh.map(({ item }) => item);
    setProblem(NO_PROBLEM);
    setNotices(files.length > room && !over ? [t.form.over(MAX_SHEETS)] : []);
    setItems((list) => {
      if (over && !over.saved) return list.map((item) => (item.key === over.key ? added[0]! : item));
      // En un documento guardado, lo nuevo siempre va al final.
      return [...list.filter((item) => item.key !== over?.key), ...added];
    });
    void process(fresh, over);
  };

  const processed = useRef(false);
  const processArriving = useEffectEvent(() => {
    if (processed.current) return;
    processed.current = true;
    void process(arriving);
  });
  useEffect(() => processArriving(), []);

  const current = items.find((item) => item.key === touched) ?? null;
  // El contenido se conserva mientras la hoja se va.
  const [lastTouched, setLastTouched] = useState<Item | null>(null);
  if (current && current !== lastTouched) setLastTouched(current);

  const rotate = async (item: Item) => {
    setTouched(null);
    if (!item.blob) return;
    patch(item.key, { blob: null });
    const photo = await openPhoto(item.blob);
    const turned = photo && (await rotatePhoto(photo));
    const blob = turned && (await encode(turned.canvas));
    for (const opened of [photo, turned]) if (opened) URL.revokeObjectURL(opened.url);
    // Si ya se había subido, hay que subirla girada.
    patch(item.key, blob ? { blob, image: URL.createObjectURL(blob), sheetId: null } : { blob: item.blob });
  };

  const isCard = kind === "vaccination_card";
  const joinsCard = isCard && hasCard;
  const preparing = items.some((item) => !item.saved && !item.blob);
  // La cartilla es una sola y no se relaciona con un registro.
  const kinds = DOCUMENT_KINDS.filter(
    (value) => value !== "vaccination_card" || initialKind === value || !(origin || (document && hasCard)),
  );

  const save = async (form: FormData) => {
    const text = (field: string) => (isCard ? "" : String(form.get(field) ?? ""));
    const input = { kind, title: text("title"), issuedOn: text("issued_on"), provider: text("provider"), link: text("link") };
    const waiting = items.filter((item) => !item.sheetId);
    setProblem(NO_PROBLEM);
    const sheetIds = new Map(items.map((item) => [item.key, item.sheetId]));

    for (const [index, item] of waiting.entries()) {
      setSaving({ n: index + 1, total: waiting.length });
      const body = new FormData();
      body.set("file", item.blob!, item.isPdf ? "archivo.pdf" : "hoja.jpg");
      const result = await uploadDocumentSheet(animalId, body);
      // Las que ya subieron se conservan: al reintentar solo van las que faltan.
      if (!result.ok) return setProblem({ status: "error", ...result });
      patch(item.key, { sheetId: result.id });
      sheetIds.set(item.key, result.id);
    }

    setSaving({ n: 1, total: 1 });
    const idsOf = (list: Item[]) => list.map((item) => sheetIds.get(item.key)!);
    const added = idsOf(items.filter((item) => !item.saved));
    const result = document
      ? await updateDocument(
          animalId,
          document.id,
          input,
          added,
          document.sheets.map((sheet) => sheet.id).filter((id) => !items.some((item) => item.saved && item.sheetId === id)),
        )
      : await saveDocument(animalId, input, added);
    if (!result.ok) {
      if (result.uploadsGone) {
        setItems((list) => list.map((item) => (item.saved ? item : { ...item, sheetId: null })));
      }
      return setProblem({ status: "error", ...result });
    }
    const notice = document ? "documento-cambios" : joinsCard ? "cartilla" : "documento";
    markSaved();
    onSaved?.();
    if (stays) return true;
    const back =
      isCard && fromCard ? `/mis-mascotas/${animalId}/cartilla?` : origin && input.link === initialLink ? `${origin}?` : `/mis-mascotas/${animalId}?vista=documentos&`;
    startTransition(() => router.push(`${back}documento=${result.id}&aviso=${notice}`));
    return true;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (items.length === 0) return setProblem({ status: "error", message: t.errors.noSheets });
    setSaving({ n: 1, total: 1 });
    const done = await save(form).catch(() => setProblem({ status: "error", message: t.errors.offline }));
    // Al terminar bien, el botón sigue ocupado hasta que cambia la pantalla.
    if (!done) setSaving(null);
  };

  const errors = (problem.status === "error" && problem.fieldErrors) || {};
  const fields = (
    <>
      {items.length === 0 ? (
        <div className={`${phrase.stack} enter`}>
          <SourceOptions onFiles={receive} />
          <DropZone disabled={saving !== null} onFiles={receive} />
        </div>
      ) : (
        <div role="group" aria-labelledby={`${uid}sheets`} className={styles.sheetsField}>
          <h3 id={`${uid}sheets`} className="visuallyHidden">
            {t.form.sheets}
          </h3>
          <ul role="list" className={styles.sheets}>
            {items.map((item, index) => {
              const waiting = !item.saved && !item.blob;
              return (
                <li key={item.key} className={styles.sheetItem}>
                  <button
                    type="button"
                    className={styles.sheet}
                    aria-label={t.form.sheet(index + 1)}
                    aria-haspopup="dialog"
                    aria-busy={waiting || undefined}
                    disabled={saving !== null || waiting}
                    onClick={() => setTouched(item.key)}
                  >
                    {item.image ? (
                      // Privada o todavía en el dispositivo: no pasa por la optimización de Next.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt="" />
                    ) : (
                      <Icon name={waiting ? "image" : "fileText"} />
                    )}
                    <span>{item.isPdf ? `${t.pdf} · ${item.size}` : waiting ? "…" : t.form.sheet(index + 1)}</span>
                  </button>
                </li>
              );
            })}
            {items.length < MAX_SHEETS ? (
              <li className={styles.sheetItem}>
                <button
                  type="button"
                  className={styles.sheet}
                  data-add=""
                  aria-haspopup="dialog"
                  disabled={saving !== null}
                  onClick={() => {
                    setReplacing(false);
                    setAdding(true);
                  }}
                >
                  <Icon name="plus" />
                  {t.form.another}
                </button>
              </li>
            ) : null}
          </ul>
          <p className={styles.hint} role="status">
            {preparing ? t.form.preparing : t.form.sheetsHint(items.length, MAX_SHEETS)}
          </p>
        </div>
      )}

      {[...notices, ...items.flatMap((item) => (item.note ? [item.note] : []))].map((notice, index) => (
        <Alert key={`${index}${notice}`} tone="warning" announce="polite">
          {notice}
        </Alert>
      ))}

      {/* Primero las hojas; lo demás aparece con ellas. */}
      <div hidden={items.length === 0} className={`${phrase.stack} ${phrase.extra} enter`}>
        <fieldset disabled={saving !== null} className={styles.words}>
          <Boxes
            problem={problem}
            boxes={[
              {
                key: "kind",
                icon: "fileText",
                label: t.form.kind,
                text: kind,
                open: true,
                panel: (
                  <RadioGroup
                    id={`${uid}kind`}
                    name="kind"
                    legend={<span className="visuallyHidden">{t.form.kind}</span>}
                    appearance="boxes"
                    defaultValue={kind}
                    onValueChange={(value) => setKind(value as DocumentKind)}
                    options={kinds.map((value) => ({ value, label: t.kinds[value], icon: kindIcons[value] }))}
                  />
                ),
              },
              ...(isCard
                ? []
                : [
                    {
                      key: "date",
                      icon: "calendar" as const,
                      label: t.form.date,
                      short: t.boxes.date,
                      text: dayWords(issuedOn, today),
                      optional: true,
                      invalid: errors.issuedOn !== undefined,
                      panel: (finish: () => void) => (
                        <DayPanel id={`${uid}date`} name="issued_on" label={t.form.date} today={today} value={issuedOn} clearable error={errors.issuedOn} onChange={setIssuedOn} finish={finish} />
                      ),
                    },
                    {
                      key: "provider",
                      icon: "stethoscope" as const,
                      label: t.form.provider,
                      short: t.boxes.provider,
                      text: provider.trim(),
                      optional: true,
                      invalid: errors.provider !== undefined,
                      panel: (finish: () => void) => (
                        <VetPanel id={`${uid}provider`} name="provider" label={t.form.provider} value={provider} error={errors.provider} onChange={setProvider} finish={finish} />
                      ),
                    },
                  ]),
            ]}
          />
        </fieldset>
        {joinsCard && !document ? <Alert>{t.form.hasCard(name)}</Alert> : null}
        {/* Ocultos y no quitados: al volver de «Cartilla» sigue lo escrito. */}
        <div hidden={isCard} className={`${phrase.stack} ${phrase.extra}`}>
          <Extras
            items={[
              {
                key: "title",
                label: t.boxes.addName,
                shown: Boolean(document?.title) || errors.title !== undefined,
                content: (
                  <FormField id={`${uid}title`} label={<OptionalLabel>{t.form.name}</OptionalLabel>} error={errors.title}>
                    {(control) => (
                      <Input {...control} name="title" autoComplete="off" maxLength={TITLE_MAX} placeholder={placeholders[kind]} defaultValue={document?.title} />
                    )}
                  </FormField>
                ),
              },
              ...(links.length > 0
                ? [
                    {
                      key: "link",
                      label: t.boxes.addLink,
                      shown: initialLink !== "",
                      content: (
                        <FormField id={`${uid}link`} label={<OptionalLabel>{t.form.link}</OptionalLabel>}>
                          {(control) => <Select {...control} name="link" options={links} defaultValue={initialLink} placeholder={t.form.linkChoose} />}
                        </FormField>
                      ),
                    },
                  ]
                : []),
            ]}
          />
          {links.length === 0 && initialLink ? <input type="hidden" name="link" value={initialLink} /> : null}
        </div>
      </div>
      {items.length > 0 ? (
        <p className={styles.privacy}>
          <Icon name="lock" size="sm" />
          {t.source.private}
        </p>
      ) : null}
    </>
  );
  return (
    <>
      <form
        ref={formRef}
        id={`${uid}form`}
        data-draft={`${kind} ${items.map((item) => item.key).join()}`}
        data-unsaved={items.some((item) => !item.saved) || undefined}
        className={phrase.form}
        noValidate onSubmit={(event) => void onSubmit(event)}
      >
        {problem.status === "error" ? (
          <div data-form-message tabIndex={-1}>
            <Alert tone="danger" title={problem.message} announce="polite" />
          </div>
        ) : null}
        {fields}
        <SheetFoot hidden={hidden || items.length === 0}>
          <Button
            type="submit"
            form={`${uid}form`}
            disabled={preparing}
            loading={saving !== null}
            loadingLabel={saving ? t.form.saving(saving.n, saving.total) : undefined}
          >
            {document ? t.form.saveChanges : joinsCard ? t.form.saveCard : t.form.save}
          </Button>
        </SheetFoot>
      </form>

      <PetSheet open={adding} petId={animalId} art="document" title={replacing ? t.form.replace : t.add} onClose={() => setAdding(false)}>
        <SourceOptions
          single={replacing}
          onFiles={(files) => {
            setAdding(false);
            receive(files, replacing && lastTouched ? lastTouched : undefined);
          }}
        />
      </PetSheet>

      <PetSheet
        open={current !== null}
        petId={animalId}
        art="document"
        title={t.form.sheet(items.findIndex((item) => item.key === lastTouched?.key) + 1)}
        onClose={() => setTouched(null)}
      >
        {lastTouched ? (
          <ul role="list" className={menu.list}>
            {lastTouched.isPdf || lastTouched.saved ? null : (
              <Action icon="rotateCw" label={t.form.rotate} onClick={() => void rotate(lastTouched)} />
            )}
            <Action
              icon="camera"
              label={t.form.replace}
              onClick={() => {
                setTouched(null);
                setReplacing(true);
                setAdding(true);
              }}
            />
            <Action
              icon="trash"
              label={t.form.remove}
              danger
              onClick={() => {
                setTouched(null);
                setItems((list) => list.filter((item) => item.key !== lastTouched.key));
              }}
            />
          </ul>
        ) : null}
      </PetSheet>
    </>
  );
}

function Action({
  icon,
  label,
  danger = false,
  onClick,
}: {
  icon: "rotateCw" | "camera" | "trash";
  label: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button type="button" className={menu.option} data-tone={danger ? "danger" : undefined} onClick={onClick}>
        <span className={menu.dot} data-kind={danger ? "danger" : "note"}>
          <Icon name={icon} />
        </span>
        <span className={menu.text}>
          <span className={menu.label}>{label}</span>
        </span>
      </button>
    </li>
  );
}
