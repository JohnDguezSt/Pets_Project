/*
 * Archivo de calendario (.ics, RFC 5545) con las tomas que faltan de un
 * tratamiento (decisión D4). Cada toma es un evento de 15 minutos con una
 * alerta a la hora; el UID es el de la toma, así que volver a importar el
 * archivo no duplica eventos en los calendarios que respetan el UID.
 */

export type IcsEvent = {
  uid: string;
  /** Instante en ISO (UTC). */
  start: string;
  title: string;
  description: string;
};

/** Texto escapado según RFC 5545 §3.3.11. */
export function escapeText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Líneas de más de 75 octetos se doblan con CRLF + espacio (§3.1), sin partir caracteres. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    const limit = out.length === 0 ? 75 : 74;
    if (size + bytes > limit) {
      out.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += bytes;
  }
  out.push(current);
  return out.join("\r\n ");
}

/** «2026-12-21T15:00:00.000Z» → «20261221T150000Z». */
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function buildIcs(events: readonly IcsEvent[], calendarName: string, now = new Date()): string {
  const stamp = utc(now.toISOString());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TuPet//Tratamientos//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(calendarName)}`,
  ];
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${utc(event.start)}`,
      "DURATION:PT15M",
      `SUMMARY:${escapeText(event.title)}`,
      `DESCRIPTION:${escapeText(event.description)}`,
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeText(event.title)}`,
      "TRIGGER:PT0M",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

/** Nombre de archivo sin acentos ni símbolos: «amoxicilina-250-mg-max.ics». */
export function icsFileName(...parts: string[]): string {
  const slug = parts
    .join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || "tratamiento"}.ics`;
}
