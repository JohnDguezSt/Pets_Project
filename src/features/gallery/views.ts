import type { DatePrecision } from "@/domain/animals/age";
import { type CivilDate, toIsoDate } from "@/domain/animals/age";
import {
  type CelebrationFacts,
  type Milestone,
  milestoneDate,
  milestoneSlug,
  monthsReached,
  yearlyBasis,
  yearsReached,
} from "@/domain/celebrations/celebrations";
import { milestoneLabel } from "@/features/celebrations/labels";
import { formatRecordDate } from "@/features/health/format";
import { getMessages } from "@/i18n";
import type { GalleryPhoto } from "@/server/gallery";
import type { PhotoView } from "./Gallery";

const short = (iso: string, precision: DatePrecision = "day") => {
  const text = formatRecordDate(iso, precision, "short");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/**
 * Día con el que se acomoda una foto: el que se tomó; si no se sabe, el de su
 * festejo; y si no tiene, el día en que se subió.
 */
function dayOf(photo: GalleryPhoto, facts: CelebrationFacts): { iso: string; precision: DatePrecision; own: boolean } {
  if (photo.takenOn) return { iso: photo.takenOn, precision: "day", own: true };
  const when = photo.milestone ? milestoneDate(facts, photo.milestone) : null;
  return when
    ? { iso: toIsoDate(when.date), precision: when.wholeMonth ? "month" : "day", own: true }
    : { iso: photo.addedOn, precision: "day", own: false };
}

/** De la más reciente a la más antigua; las del mismo día, como se agregaron. */
const byDay = (photos: GalleryPhoto[], facts: CelebrationFacts) =>
  [...photos].sort((a, b) => dayOf(b, facts).iso.localeCompare(dayOf(a, facts).iso));

/** Fotos para el carrusel: la principal primero y luego de la más reciente a la más antigua. */
export function photoViews(photos: GalleryPhoto[], mainPath: string | null, name: string, facts: CelebrationFacts): PhotoView[] {
  const t = getMessages().gallery;
  const sorted = byDay(photos, facts);
  const ordered = [...sorted.filter((p) => p.path === mainPath), ...sorted.filter((p) => p.path !== mainPath)];
  return ordered.map((photo) => {
    const day = dayOf(photo, facts);
    const date = short(day.iso, day.precision);
    const title = photo.milestone ? milestoneLabel(photo.milestone) : date;
    return {
      id: photo.id,
      large: photo.large,
      thumbnail: photo.thumbnail,
      title,
      detail: photo.milestone ? date : null,
      milestone: photo.milestone ? milestoneSlug(photo.milestone) : null,
      date,
      iso: day.iso,
      ownDate: day.own,
      alt: t.photoAlt(name, photo.milestone ? title : t.addedOn(date)),
    };
  });
}

export type DayTile = {
  photoId: string;
  /** «3 años» o su fecha completa. */
  label: string;
  /** Festejo al que pertenece («3 años»), o null. */
  event: string | null;
  /** «22 dic», o «Diciembre». */
  day: string;
};
export type YearTile = { milestone: Milestone; label: string; photoId: string | null };
export type MonthTile = { number: number; milestone: Milestone; photoId: string | null; reached: boolean };
export type GallerySections = {
  years: { kind: "birthday" | "home"; tiles: YearTile[] } | null;
  months: MonthTile[] | null;
  /** Todas, por el año en que se tomaron. */
  all: { year: string; tiles: DayTile[] }[];
  /** No hay fecha con la que festejar. */
  needsDate: boolean;
  /** La última que se agregó, si es reciente: lleva la etiqueta «Nueva». */
  freshId: string | null;
};

/** Años sin foto que se ofrecen completar (los más recientes). */
const RECENT_YEARS = 5;
/** Días que la última foto lleva la etiqueta «Nueva». */
const FRESH_DAYS = 7;

/** Todas las fotos por año y, aparte, las de sus festejos. */
export function gallerySections(photos: GalleryPhoto[], facts: CelebrationFacts, today: CivilDate): GallerySections {
  // Una por festejo; si quedaran varias de antes, la más reciente.
  const byMilestone = new Map<string, GalleryPhoto>();
  for (const photo of photos) {
    const slug = photo.milestone ? milestoneSlug(photo.milestone) : null;
    if (slug && !byMilestone.has(slug)) byMilestone.set(slug, photo);
  }
  const photoFor = (milestone: Milestone) => byMilestone.get(milestoneSlug(milestone));

  const all: GallerySections["all"] = [];
  for (const photo of byDay(photos, facts)) {
    const day = dayOf(photo, facts);
    const date = short(day.iso, day.precision);
    const year = day.iso.slice(0, 4);
    const event = photo.milestone ? milestoneLabel(photo.milestone) : null;
    if (all.at(-1)?.year !== year) all.push({ year, tiles: [] });
    // El año ya está en el título del grupo.
    all.at(-1)!.tiles.push({ photoId: photo.id, label: event ?? date, event, day: date.replace(/( de)? \d{4}$/, "") });
  }
  const freshFrom = new Date(Date.UTC(today.year, today.month - 1, today.day - FRESH_DAYS)).toISOString().slice(0, 10);

  const basis = yearlyBasis(facts);
  const reached = yearsReached(facts, today);
  let years: GallerySections["years"] = null;
  if (basis) {
    const withPhoto = photos.flatMap((p) => (p.milestone?.kind === basis.kind ? [p.milestone.number] : []));
    const recent = Array.from({ length: Math.min(reached, RECENT_YEARS) }, (_, index) => reached - index);
    const numbers = [...new Set([...recent, ...withPhoto])].sort((a, b) => b - a);
    const tiles = numbers.map((number): YearTile => {
      const milestone: Milestone = { kind: basis.kind, number };
      const photo = photoFor(milestone);
      return {
        milestone,
        label: getMessages().celebrations.years(number),
        photoId: photo?.id ?? null,
      };
    });
    if (tiles.length > 0) years = { kind: basis.kind, tiles };
  }

  const monthsDone = monthsReached(facts, today);
  const hasMonthPhotos = photos.some((photo) => photo.milestone?.kind === "month");
  const months =
    monthsDone !== null && (facts.monthly || hasMonthPhotos)
      ? Array.from({ length: 12 }, (_, index): MonthTile => {
          const number = index + 1;
          // El mes 12 es su primer cumpleaños.
          const milestone: Milestone = number === 12 ? { kind: "birthday", number: 1 } : { kind: "month", number };
          return { number, milestone, photoId: photoFor(milestone)?.id ?? null, reached: number <= monthsDone };
        })
      : null;

  const newest = photos[0];
  return {
    years,
    months,
    all,
    needsDate: basis === null,
    freshId: newest && newest.addedOn >= freshFrom ? newest.id : null,
  };
}
