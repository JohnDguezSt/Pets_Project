import { daysBetween } from "@/domain/animals/age";
import { getMessages } from "@/i18n";
import type { DiaryPeriod, ReportData } from "./data";

/*
 * La ficha (maqueta del hito 4) en hojas tamaño carta. Aquí solo se decide qué
 * va en qué lugar; `pdf.ts` lo escribe en el PDF y `ReportPage` lo dibuja en
 * la vista previa, así que las dos siempre coinciden.
 * Medidas en píxeles de la maqueta (816 × 1056), con el origen arriba.
 */
export const PAGE = { width: 816, height: 1056 } as const;

export type FontName = "text" | "strong" | "title" | "name";

export type Op =
  | { type: "text"; x: number; /** Línea base. */ y: number; text: string; font: FontName; size: number; color: string }
  | { type: "box"; x: number; y: number; width: number; height: number; radius: number; color: string }
  | { type: "photo"; x: number; y: number; size: number; radius: number };

export type ReportOptions = {
  vaccines: boolean;
  parasites: boolean;
  treatments: boolean;
  weight: boolean;
  notes: boolean;
  /** Los últimos días de su diario; 0, sin él. */
  diary: 0 | DiaryPeriod;
  /** Motivo y preguntas de su próxima cita. */
  visit: boolean;
  /** Su veterinario habitual. */
  vet: boolean;
  /** Nombre de la persona responsable; vacío si no lo quiere incluir. */
  owner: string;
};

export type Measure = (text: string, font: FontName, size: number) => number;

const INK = "#17172b";
const SOFT = "#5a5a72";
const LINE = "#e4dfd3";
const LEFT = 52;
const RIGHT = PAGE.width - 52;
const WIDTH = RIGHT - LEFT;
const TOP = 46;
/** Donde empieza el pie: el contenido no pasa de aquí. */
const BOTTOM = 984;
const GAP = 19;

/** Parte el texto en renglones; una palabra que no cabe sola se corta. */
export function wrap(text: string, width: number, fits: (text: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (fits(next) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const char of word) {
      if (line && fits(line + char) > width) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  }
  return line ? [...lines, line] : lines;
}

export function layoutReport(data: ReportData, options: ReportOptions, measure: Measure): Op[][] {
  const t = getMessages().report.pdf;
  const pages: Op[][] = [[]];
  let y = TOP;
  const put = (...ops: Op[]) => pages.at(-1)!.push(...ops);

  type Style = { font: FontName; size: number; color?: string; leading?: number };
  const lineHeight = ({ size, leading = 1.35 }: Style) => size * leading;
  const split = (text: string, width: number, style: Style) =>
    wrap(text, width, (part) => measure(part, style.font, style.size));
  /** Escribe los renglones desde `top` y devuelve dónde terminan. */
  const write = (lines: readonly string[], x: number, top: number, style: Style, align: "start" | "end" = "start") => {
    const height = lineHeight(style);
    lines.forEach((text, index) => {
      put({
        type: "text",
        x: align === "end" ? x - measure(text, style.font, style.size) : x,
        y: top + height * index + height / 2 + style.size * 0.35,
        text,
        font: style.font,
        size: style.size,
        color: style.color ?? INK,
      });
    });
    return top + height * lines.length;
  };
  const rule = (at: number, color: string, height: number) =>
    put({ type: "box", x: LEFT, y: at, width: WIDTH, height, radius: 0, color });

  const newPage = () => {
    pages.push([]);
    y = write([t.continues(data.name)], LEFT, TOP, { font: "title", size: 15 }) + GAP;
  };
  /** Pasa a otra hoja si lo que sigue no cabe en esta. */
  const reserve = (height: number) => {
    if (y + height <= BOTTOM) return false;
    newPage();
    return true;
  };

  /* ---------- Encabezado ---------- */
  const PHOTO = 128;
  const ASIDE = 232;
  put({ type: "photo", x: LEFT, y, size: PHOTO, radius: 26 });
  const textLeft = LEFT + PHOTO + 22;
  const textWidth = RIGHT - ASIDE - 22 - textLeft;
  const sizes = [46, 38, 30, 24];
  const nameSize = sizes.find((size) => split(data.name, textWidth, { font: "name", size }).length <= 2) ?? 24;
  const nameStyle: Style = { font: "name", size: nameSize, leading: 1.1 };
  const kindStyle: Style = { font: "text", size: 16, color: SOFT };
  const nameLines = split(data.name, textWidth, nameStyle);
  const kindLines = split(data.kind, textWidth, kindStyle);
  const titleHeight = nameLines.length * lineHeight(nameStyle) + kindLines.length * lineHeight(kindStyle);
  const titleTop = y + Math.max(0, (PHOTO - titleHeight) / 2);
  const titleEnd = write(kindLines, textLeft, write(nameLines, textLeft, titleTop, nameStyle), kindStyle);

  const asideTitle: Style = { font: "title", size: 15 };
  const asideStyle: Style = { font: "text", size: 12, color: SOFT };
  const asideLines = [t.generated(data.generatedOn), ...(options.owner ? [t.owner(options.owner)] : [])].flatMap((text) =>
    split(text, ASIDE, asideStyle),
  );
  const asideHeight = lineHeight(asideTitle) + asideLines.length * lineHeight(asideStyle);
  const asideTop = y + Math.max(0, (PHOTO - asideHeight) / 2);
  write(asideLines, RIGHT, write([t.title], RIGHT, asideTop, asideTitle, "end"), asideStyle, "end");
  y = Math.max(y + PHOTO, titleEnd) + GAP;

  /* ---------- Datos ---------- */
  const PAD = 18;
  const COLUMN_GAP = 18;
  const column = (WIDTH - PAD * 2 - COLUMN_GAP * 3) / 4;
  const [last, previous] = data.weights;
  const facts: { label: string; value: string; span: 1 | 2 }[] = [
    { label: t.birth, value: data.birth ?? t.missing, span: 1 },
    { label: t.age, value: data.age ?? t.missing, span: 1 },
    { label: t.microchip, value: data.microchip ?? t.missing, span: 2 },
  ];
  if (options.weight) {
    facts.push({ label: last ? t.lastWeight(last.date) : t.weight, value: last?.value ?? t.missing, span: 1 });
    if (previous) facts.push({ label: t.previousWeight(previous.date), value: previous.value, span: 1 });
  }
  facts.push({ label: t.marks, value: data.marks ?? t.missing, span: 2 });
  if (data.food) facts.push({ label: t.food, value: data.food, span: 2 });

  const label: Style = { font: "text", size: 12, color: SOFT };
  const value: Style = { font: "strong", size: 15 };
  const rows: { x: number; label: string[]; value: string[] }[][] = [[]];
  let used = 0;
  for (const fact of facts) {
    if (used + fact.span > 4) {
      rows.push([]);
      used = 0;
    }
    const width = column * fact.span + COLUMN_GAP * (fact.span - 1);
    rows.at(-1)!.push({
      x: LEFT + PAD + used * (column + COLUMN_GAP),
      label: split(fact.label, width, label),
      value: split(fact.value, width, value),
    });
    used += fact.span;
  }
  const rowHeight = (row: (typeof rows)[number]) =>
    Math.max(...row.map((cell) => cell.label.length * lineHeight(label) + cell.value.length * lineHeight(value)));
  const factsHeight = 30 + rows.reduce((total, row) => total + rowHeight(row), 0) + 11 * (rows.length - 1);
  put({ type: "box", x: LEFT, y, width: WIDTH, height: factsHeight, radius: 16, color: "#f7f5f0" });
  let rowTop = y + 15;
  for (const row of rows) {
    for (const cell of row) write(cell.value, cell.x, write(cell.label, cell.x, rowTop, label), value);
    rowTop += rowHeight(row) + 11;
  }
  y += factsHeight + GAP;

  /* ---------- Afecciones y antecedentes: siempre ---------- */
  const alertTitle: Style = { font: "title", size: 17 };
  const alertStyle: Style = { font: "text", size: 15 };
  const note = (title: string, lines: readonly string[], color: string) => {
    const written = lines.flatMap((text) => split(text, WIDTH - PAD * 2, alertStyle));
    const height = 26 + lineHeight(alertTitle) + written.length * lineHeight(alertStyle);
    reserve(height);
    put({ type: "box", x: LEFT, y, width: WIDTH, height, radius: 16, color });
    write(written, LEFT + PAD, write([title], LEFT + PAD, y + 13, alertTitle), alertStyle);
    y += height + GAP / 2;
  };
  // Muchos renglones cortos se juntan para que no ocupen toda la hoja.
  for (const { title, lines } of data.conditions) note(title, lines.length > 8 ? [lines.join(" · ")] : lines, "#ffe3b8");
  if (options.visit && data.visit) {
    note(t.visit, [data.visit.reason, ...data.visit.questions.map((text, index) => `${index + 1}. ${text}`)], "#dde9ea");
  }
  y += GAP / 2;

  /* ---------- Tablas ---------- */
  const headStyle: Style = { font: "text", size: 12, color: SOFT };
  const table = (
    section: { title: string; columns: readonly string[]; none: string },
    shares: readonly number[],
    items: readonly string[][],
  ) => {
    const total = shares.reduce((sum, share) => sum + share, 0);
    const widths = shares.map((share) => (WIDTH * share) / total);
    const lefts = widths.map((_, index) => LEFT + widths.slice(0, index).reduce((sum, width) => sum + width, 0));
    const cellStyle = (index: number): Style => ({ font: index === 0 ? "strong" : "text", size: 14 });
    const cells = items.map((item) => item.map((text, index) => split(text, widths[index]! - 10, cellStyle(index))));
    const heightOf = (row: string[][]) => 14 + Math.max(...row.map((lines) => lines.length)) * lineHeight(cellStyle(0));
    const titleStyle: Style = { font: "title", size: 19 };
    const columnsTop = () => {
      section.columns.forEach((text, index) => write([text], lefts[index]!, y + 3, headStyle));
      y += lineHeight(headStyle) + 8;
      rule(y, INK, 1.5);
      y += 1.5;
    };

    // El título nunca se queda solo al final de una hoja.
    reserve(lineHeight(titleStyle) + 32 + (cells[0] ? heightOf(cells[0]) : 24));
    y = write([section.title], LEFT, y, titleStyle) + 5;
    if (cells.length === 0) {
      y = write([section.none], LEFT, y, { font: "text", size: 14, color: SOFT }) + GAP;
      return;
    }
    columnsTop();
    for (const row of cells) {
      const height = heightOf(row);
      if (reserve(height + 1)) columnsTop();
      row.forEach((lines, index) => write(lines, lefts[index]!, y + 7, cellStyle(index)));
      y += height;
      rule(y, LINE, 1);
      y += 1;
    }
    y += GAP;
  };
  if (options.treatments) table(t.treatments, [22, 38, 24, 16], data.treatments);
  if (options.vaccines) table(t.vaccines, [23, 19, 19, 22, 17], data.vaccines);
  if (options.parasites) table(t.parasites, [28, 32, 18, 22], data.parasites);
  if (options.notes) table(data.notesChosen ? { ...t.notes, title: t.chosenNotes } : t.notes, [16, 84], data.notes);
  if (options.diary) {
    const since = options.diary;
    const { title, ...section } = t.diary;
    table(
      { ...section, title: title(getMessages().report.diaryPeriods[since]) },
      [16, 22, 62],
      data.diary.filter(({ day }) => daysBetween(day, data.today) < since).map(({ row }) => row),
    );
  }
  if (options.vet && data.vet) note(t.vet, [data.vet], "#f7f5f0");

  /* ---------- Pie ---------- */
  const foot: Style = { font: "text", size: 12, color: SOFT };
  const all = pages.length;
  const drawn = pages.splice(0);
  for (const [index, page] of drawn.entries()) {
    pages.push(page);
    rule(BOTTOM + 8, INK, 1.5);
    write(split(t.disclaimer, WIDTH - 90, foot), LEFT, BOTTOM + 18, foot);
    write([t.pageOf(index + 1, all)], RIGHT, BOTTOM + 18, foot, "end");
  }
  return pages;
}
