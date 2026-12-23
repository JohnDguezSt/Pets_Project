import { toIsoDate, todayIn } from "@/domain/animals/age";
import { type DocumentKind, formatBytes, isAlmostFull, type Usage } from "@/domain/documents/documents";
import { formatRecordDate } from "@/features/health/format";
import { getMessages } from "@/i18n";
import { type AnimalDocument, sheetUrl } from "@/server/documents";
import { type DocumentLinkView, linkValue, linkView } from "./links";

export type SheetView = { id: string; isPdf: boolean; size: string; src: string; thumbnail: string | null };

/** Un documento listo para mostrarse: textos y direcciones ya resueltos en el servidor. */
export type DocumentView = {
  id: string;
  kind: DocumentKind;
  title: string;
  /** «17 dic 2026 · Clínica Patitas». */
  detail: string;
  /** «3 hojas» o «PDF de 1.2 MB». */
  contents: string;
  /** Registro o tratamiento del que es. */
  link: DocumentLinkView | null;
  sheets: SheetView[];
};

export type DocumentsView = {
  card: (DocumentView & { updated: string }) | null;
  others: DocumentView[];
  used: string;
  limit: string;
  almostFull: boolean;
};

export function sheetViews(item: AnimalDocument): SheetView[] {
  return item.sheets.map((sheet) => ({
    id: sheet.id,
    isPdf: sheet.isPdf,
    size: formatBytes(sheet.bytes),
    src: sheetUrl(item.animalId, sheet.id, sheet.isPdf ? "archivo.pdf" : "hoja.webp"),
    thumbnail: sheet.isPdf ? null : sheetUrl(item.animalId, sheet.id, "miniatura.webp"),
  }));
}

/** El año sobra si es el actual: «22 dic». */
const shortDay = (iso: string, today: string) =>
  formatRecordDate(iso, "day", "short").replace(iso.slice(0, 4) === today.slice(0, 4) ? /\s(de )?\d{4}$/ : /$^/, "");

/** Nombre que propone la app cuando no se escribe uno: «Receta del 22 dic». */
export function defaultTitle(kind: DocumentKind, day: string | null, today: string): string {
  const t = getMessages().documents;
  if (kind === "vaccination_card") return t.card;
  return t.defaultTitle(kind === "other" ? t.otherTitle : t.kinds[kind], day && shortDay(day, today));
}

export const placeholderTitles = (today: string): Record<DocumentKind, string> => ({
  vaccination_card: defaultTitle("vaccination_card", today, today),
  prescription: defaultTitle("prescription", today, today),
  study: defaultTitle("study", today, today),
  other: defaultTitle("other", today, today),
});

/** Con qué registros y tratamientos pueden estar relacionados. */
type Linkable = Parameters<typeof linkView>[1];

export function documentView(item: AnimalDocument, today: string, linkable: Linkable): DocumentView {
  const t = getMessages().documents;
  const photos = item.sheets.filter((sheet) => !sheet.isPdf).length;
  const pdfs = item.sheets.filter((sheet) => sheet.isPdf);
  const size = formatBytes(pdfs.reduce((total, sheet) => total + sheet.bytes, 0));
  const pdfText = pdfs.length === 1 ? t.pdfOf(size) : t.pdfs(pdfs.length, size);
  const date = item.issuedOn && item.precision ? formatRecordDate(item.issuedOn, item.precision, "short") : null;
  return {
    id: item.id,
    kind: item.kind,
    title: item.title ?? defaultTitle(item.kind, item.precision === "day" ? item.issuedOn : null, today),
    detail: [date, item.provider].filter(Boolean).join(" · "),
    contents: pdfs.length === 0 ? t.sheets(photos) : photos === 0 ? pdfText : t.and(t.sheets(photos), pdfText),
    link: linkView(linkValue(item), linkable),
    sheets: sheetViews(item),
  };
}

export function documentViews(
  items: readonly AnimalDocument[],
  usage: Usage,
  today: string,
  timeZone: string,
  linkable: Linkable,
): DocumentsView {
  const view = (item: AnimalDocument) => documentView(item, today, linkable);
  const card = items.find((item) => item.kind === "vaccination_card");
  return {
    card: card
      ? { ...view(card), updated: shortDay(toIsoDate(todayIn(timeZone, new Date(card.updatedAt))), today) }
      : null,
    others: items.filter((item) => item !== card).map(view),
    used: formatBytes(usage.used).replace(/^1 KB$/, usage.used === 0 ? "0 MB" : "1 KB"),
    limit: formatBytes(usage.limit),
    almostFull: isAlmostFull(usage),
  };
}
