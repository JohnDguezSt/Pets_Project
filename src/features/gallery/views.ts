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

/** Día (o mes) de un festejo: «22 dic 2024», «Diciembre de 2024». */
function milestoneDay(facts: CelebrationFacts, milestone: Milestone): string | null {
  const when = milestoneDate(facts, milestone);
  return when ? short(toIsoDate(when.date), when.wholeMonth ? "month" : "day") : null;
}

/** Fotos para el carrusel: la principal primero y luego de la más reciente a la más antigua. */
export function photoViews(photos: GalleryPhoto[], mainPath: string | null, name: string, facts: CelebrationFacts): PhotoView[] {
  const t = getMessages().gallery;
  const ordered = [...photos.filter((p) => p.path === mainPath), ...photos.filter((p) => p.path !== mainPath)];
  return ordered.map((photo) => {
    const added = short(photo.addedOn);
    const title = photo.milestone ? milestoneLabel(photo.milestone) : added;
    return {
      id: photo.id,
      large: photo.large,
      thumbnail: photo.thumbnail,
      title,
      detail: photo.milestone ? (photo.takenOn ? short(photo.takenOn) : milestoneDay(facts, photo.milestone)) : null,
      alt: t.photoAlt(name, photo.milestone ? title : t.addedOn(added)),
    };
  });
}

export type YearTile = { milestone: Milestone; label: string; day: string | null; photoId: string | null };
export type MonthTile = { number: number; milestone: Milestone; photoId: string | null; reached: boolean };
export type GallerySections = {
  years: { kind: "birthday" | "home"; tiles: YearTile[] } | null;
  months: MonthTile[] | null;
  /** Las que no salen en las secciones de arriba. */
  more: GalleryPhoto[];
  /** No hay fecha con la que festejar. */
  needsDate: boolean;
  /** La última que se agregó, si es reciente: lleva la etiqueta «Nueva». */
  freshId: string | null;
};

/** Años sin foto que se ofrecen completar (los más recientes). */
const RECENT_YEARS = 5;
/** Días que la última foto lleva la etiqueta «Nueva». */
const FRESH_DAYS = 7;

/** Reparte las fotos entre sus cumpleaños, su primer año y «Más fotos». */
export function gallerySections(photos: GalleryPhoto[], facts: CelebrationFacts, today: CivilDate): GallerySections {
  // La más reciente de cada festejo; si hay otra del mismo, va en «Más fotos».
  const byMilestone = new Map<string, GalleryPhoto>();
  for (const photo of photos) {
    const slug = photo.milestone ? milestoneSlug(photo.milestone) : null;
    if (slug && !byMilestone.has(slug)) byMilestone.set(slug, photo);
  }
  const used = new Set<string>();
  const take = (milestone: Milestone) => {
    const photo = byMilestone.get(milestoneSlug(milestone));
    if (photo) used.add(photo.id);
    return photo;
  };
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
      const photo = take(milestone);
      return {
        milestone,
        label: getMessages().celebrations.years(number),
        day: milestoneDay(facts, milestone),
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
          return { number, milestone, photoId: take(milestone)?.id ?? null, reached: number <= monthsDone };
        })
      : null;

  const newest = photos[0];
  return {
    years,
    months,
    more: photos.filter((photo) => !used.has(photo.id)),
    needsDate: basis === null,
    freshId: newest && newest.addedOn >= freshFrom ? newest.id : null,
  };
}
