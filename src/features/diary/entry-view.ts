import { daysBetween } from "@/domain/animals/age";
import type { Mood, Sign } from "@/domain/diary/diary";
import { formatRecordDate } from "@/features/health/format";
import { formatDateShort, formatDayMonthShort, formatTime, localParts } from "@/features/treatments/format";
import { getMessages, locale } from "@/i18n";
import type { DiaryEntry } from "@/server/diary";
import type { HealthRecord } from "@/server/health";
import { photoUrl } from "@/server/photos";
import { moodLabel } from "./mood";

const t = getMessages().diary;

/** Una entrada como la ve la interfaz, ya en la zona de la persona. */
export type EntryView = {
  id: string;
  day: string;
  /** «Hoy, 9:10», «Ayer», «Sáb 26», «14 nov 2025». */
  when: string;
  mood: Mood | null;
  signs: Sign[];
  note: string | null;
  photo: string | null;
  title: string;
  /** Lo demás que se notó y lo que se escribió. */
  more: string;
};

/** Una nota de antes de que hubiera diario. */
export type NoteView = { id: string; day: string; when: string; note: string };

const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });

export function whenOf(day: string, today: string, time: string | null): string {
  const ago = daysBetween(day, today);
  if (ago <= 0) return time ? t.todayAt(formatTime(time)) : t.today;
  if (ago === 1) return t.yesterday;
  if (day.slice(0, 4) !== today.slice(0, 4)) return formatDateShort(day);
  if (day.slice(0, 7) !== today.slice(0, 7)) return formatDayMonthShort(day);
  const name = weekday.format(new Date(`${day}T00:00:00Z`)).replace(".", "");
  return `${name.charAt(0).toLocaleUpperCase(locale)}${name.slice(1)} ${Number(day.slice(8))}`;
}

export function entryView(entry: DiaryEntry, { timeZone, today, sex }: { timeZone: string; today: string; sex: string | null }): EntryView {
  const { date, time } = localParts(entry.occurredAt, timeZone);
  const signs = entry.signs.map((sign) => t.signs[sign]);
  const note = entry.note?.replace(/\s+/g, " ").trim() || null;
  const mood = entry.mood && moodLabel(entry.mood, sex);
  // «Algo le pasa» dice menos que lo que se le notó.
  const parts = [entry.mood === "off" && signs.length > 0 ? null : mood, ...signs, note].filter((part) => part !== null);
  const [title = t.photo, ...more] = parts;
  return {
    id: entry.id,
    day: date,
    when: whenOf(date, today, time),
    mood: entry.mood,
    signs: entry.signs,
    note: entry.note,
    photo: entry.photoPath && photoUrl(entry.photoPath, "grande"),
    title,
    more: more.join(". "),
  };
}

export const noteViews = (records: readonly HealthRecord[], today: string): NoteView[] =>
  records.flatMap((record) =>
    record.kind === "note" && record.status === "active" && record.note
      ? [
          {
            id: record.id,
            day: record.occurredOn,
            when: t.noteOf(record.precision === "day" ? whenOf(record.occurredOn, today, null) : formatRecordDate(record.occurredOn, record.precision, "short")),
            note: record.note,
          },
        ]
      : [],
  );
