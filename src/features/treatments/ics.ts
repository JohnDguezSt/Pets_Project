/*
 * Archivo de calendario (.ics, RFC 5545): las tomas que faltan de un
 * tratamiento (decisión D4) o una cita. De entrada, cada evento dura 15 minutos
 * y alerta a la hora. El UID es el de la toma o la cita: volver a importar el
 * archivo no duplica eventos en los calendarios que respetan el UID.
 */

export type IcsEvent = {
  uid: string;
  /** Instante en ISO (UTC) o, si dura todo el día, su fecha (AAAA-MM-DD). */
  start: string;
  title: string;
  description: string;
  location?: string;
  minutes?: number;
  /** Cuándo avisa, en duraciones de iCalendar: «-P1D», un día antes. */
  alarms?: readonly string[];
  /** Sube con cada cambio: el calendario actualiza el evento que ya tenía. */
  sequence?: number;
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
    "PRODID:-//TuPet//Cuidados//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(calendarName)}`,
  ];
  for (const event of events) {
    const allDay = /^\d{4}-\d{2}-\d{2}$/.test(event.start);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${stamp}`,
      `SEQUENCE:${event.sequence ?? 0}`,
      allDay ? `DTSTART;VALUE=DATE:${event.start.replace(/-/g, "")}` : `DTSTART:${utc(event.start)}`,
      `DURATION:${allDay ? "P1D" : `PT${event.minutes ?? 15}M`}`,
      `SUMMARY:${escapeText(event.title)}`,
      ...(event.description ? [`DESCRIPTION:${escapeText(event.description)}`] : []),
      ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
      "TRANSP:TRANSPARENT",
      ...(event.alarms ?? ["PT0M"]).flatMap((trigger) => [
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeText(event.title)}`,
        `TRIGGER:${trigger}`,
        "END:VALARM",
      ]),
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
