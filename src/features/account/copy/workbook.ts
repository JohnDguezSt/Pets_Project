import { zip } from "./zip";

export type Cell = string | number | null;
/** Una hoja: sus columnas y sus renglones. */
export type SheetData = { name: string; columns: readonly string[]; rows: Cell[][] };

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const TYPES = "application/vnd.openxmlformats-officedocument.spreadsheetml";

const escape = (text: string) =>
  text
    // XML no admite estos caracteres de control.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** El texto va siempre como texto: ni fórmulas ni microchips en notación científica. */
function cell(value: Cell, style = 0): string {
  if (value === null || value === "") return "<c/>";
  if (typeof value === "number") return `<c s="${style}"><v>${value}</v></c>`;
  return `<c s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
}

const row = (cells: readonly Cell[], style?: number) => `<row>${cells.map((value) => cell(value, style)).join("")}</row>`;

function sheetXml({ columns, rows }: SheetData): string {
  const widths = columns.map((column, index) => {
    const longest = rows.reduce((max, item) => Math.max(max, String(item[index] ?? "").length), column.length);
    return `<col min="${index + 1}" max="${index + 1}" width="${Math.min(longest, 48) + 3}" customWidth="1"/>`;
  });
  return `${HEAD}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.join("")}</cols><sheetData>${row(columns, 1)}${rows.map((item) => row(item)).join("")}</sheetData></worksheet>`;
}

/** Libro .xlsx con una pestaña por hoja; lo abren Excel, Numbers y Hojas de cálculo de Google. */
export function workbook(sheets: readonly SheetData[], when: Date): Promise<Blob> {
  const each = (template: (n: number, sheet: SheetData) => string) => sheets.map((sheet, index) => template(index + 1, sheet)).join("");
  const styles = sheets.length + 1;
  const font = '<sz val="11"/><name val="Calibri"/>';
  return zip(
    [
      {
        name: "[Content_Types].xml",
        data: `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPES}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPES}.styles+xml"/>${each((n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${TYPES}.worksheet+xml"/>`)}</Types>`,
      },
      {
        name: "_rels/.rels",
        data: `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      },
      {
        name: "xl/workbook.xml",
        data: `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${RELS}"><sheets>${each((n, sheet) => `<sheet name="${escape(sheet.name)}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets></workbook>`,
      },
      {
        name: "xl/_rels/workbook.xml.rels",
        data: `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${each((n) => `<Relationship Id="rId${n}" Type="${RELS}/worksheet" Target="worksheets/sheet${n}.xml"/>`)}<Relationship Id="rId${styles}" Type="${RELS}/styles" Target="styles.xml"/></Relationships>`,
      },
      {
        // Estilo 0: normal; estilo 1: encabezado en negritas.
        name: "xl/styles.xml",
        data: `${HEAD}<styleSheet xmlns="${MAIN}"><fonts count="2"><font>${font}</font><font><b/>${font}</font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      },
      ...sheets.map((sheet, index) => ({ name: `xl/worksheets/sheet${index + 1}.xml`, data: sheetXml(sheet) })),
    ],
    when,
    `${TYPES}.sheet`,
  );
}
