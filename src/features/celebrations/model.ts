import type { CivilDate } from "@/domain/animals/age";
import { parseCivilDate, toIsoDate } from "@/domain/animals/age";
import {
  type Celebration,
  type CelebrationFacts,
  celebrationFor,
  milestoneSlug,
} from "@/domain/celebrations/celebrations";
import { getMessages, locale } from "@/i18n";
import type { AnimalSummary } from "@/server/animals";

/** Todo lo que necesita la celebración de una mascota, ya con sus textos. */
export type CelebrationItem = {
  /** Identifica el festejo: «<animal>:birthday-3». */
  key: string;
  animalId: string;
  name: string;
  careGroup: string;
  photoUrl: string | null;
  slug: string;
  /** Número enorme y, a su lado, la unidad y una aclaración («3», «años», «hoy»). */
  number: number;
  unit: string;
  unitNote: string | null;
  /** «Guardada: 3 años». */
  label: string;
  title: string;
  text: string;
  cardTitle: string;
  /** Etiqueta en la tarjeta pequeña de Inicio; null si el festejo ya pasó. */
  tag: string | null;
  /** Se abre sola: es el día (o el mes). Después queda solo la tarjeta. */
  opensAlone: boolean;
  /** Festejo de un mes: menos confeti. */
  light: boolean;
  /** Ya tiene foto: no hay tarjeta ni se abre sola. */
  done: boolean;
};

export function factsOf(
  animal: Pick<AnimalSummary, "birthDate" | "birthDatePrecision" | "arrivedOn" | "careGroup" | "celebrateMonths">,
): CelebrationFacts {
  return {
    birth: parseCivilDate(animal.birthDate),
    birthPrecision: animal.birthDatePrecision,
    arrived: parseCivilDate(animal.arrivedOn),
    careGroup: animal.careGroup,
    monthly: animal.celebrateMonths,
  };
}

const format = (date: CivilDate, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(new Date(`${toIsoDate(date)}T00:00:00Z`));

function describe(animal: AnimalSummary, celebration: Celebration, done: boolean): CelebrationItem {
  const t = getMessages().celebrations;
  const { milestone, daysAgo, wholeMonth, date } = celebration;
  const { kind, number } = milestone;
  const { name } = animal;
  const past = daysAgo > 0;
  const amount = kind === "month" ? t.months(number) : t.years(number);
  const cardLabel = kind === "home" ? t.withYou(amount) : amount;

  const title = wholeMonth
    ? t.wholeMonth(name)
    : kind === "home"
      ? (past ? t.homePast : t.home)(name, amount)
      : kind === "month"
        ? (past ? t.monthPast : t.month)(name, amount)
        : past ? t.birthdayPast(name, number) : t.birthday(name);
  const text = kind === "home" ? t.homeText : kind === "month" ? t.monthText : t.birthdayText;
  const when =
    daysAgo === 1 ? t.yesterday : daysAgo >= 7 ? t.weekAgo : t.onWeekday(format(date, { weekday: "long" }));

  return {
    key: `${animal.id}:${milestoneSlug(milestone)}`,
    animalId: animal.id,
    name,
    careGroup: animal.careGroup,
    photoUrl: animal.photoUrl?.replace(/miniatura\.webp$/, "grande.webp") ?? null,
    slug: milestoneSlug(milestone),
    number,
    unit: kind === "month" ? t.monthsUnit(number) : t.yearsUnit(number),
    unitNote: kind === "home" ? t.unitWithYou : wholeMonth ? t.unitThisMonth : past ? null : t.unitToday,
    label: amount,
    title,
    text: wholeMonth ? `${t.wholeMonthDetail(amount, format(date, { month: "long" }))} ${text}` : text,
    cardTitle: wholeMonth
      ? t.cardMonth(name, cardLabel)
      : past
        ? t.cardPast(name, cardLabel, when)
        : t.cardToday(name, cardLabel),
    tag: past ? null : wholeMonth ? t.tagMonth : kind === "home" ? t.tagHome : t.tagToday,
    opensAlone: !past,
    light: kind === "month",
    done,
  };
}

/** Festejos vigentes de las mascotas de la persona. `celebrated` = los que ya tienen foto. */
export function celebrationItems(
  animals: AnimalSummary[],
  today: CivilDate,
  celebrated: ReadonlySet<string>,
): CelebrationItem[] {
  return animals.flatMap((animal) => {
    const celebration = celebrationFor(factsOf(animal), today);
    if (!celebration) return [];
    return [describe(animal, celebration, celebrated.has(`${animal.id}:${milestoneSlug(celebration.milestone)}`))];
  });
}
