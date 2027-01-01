import { isPetColor } from "@/domain/animals/color";
import { todayIn, toIsoDate, type DatePrecision } from "@/domain/animals/age";
import { isParasiteForm, parasiteTargets } from "@/domain/parasites/parasites";
import { targetsText } from "@/features/health/format";
import { type VaccinePart, vaccineParts } from "@/domain/vaccines/schedule";
import { listParts } from "@/domain/vaccines/suggest";
import { milestoneLabel } from "@/features/celebrations/labels";
import { lookName } from "@/features/characters/character";
import { slug } from "@/features/documents/document-files";
import { defaultTitle } from "@/features/documents/views";
import { formatDose, formatSchedule, lastCivilDay, localParts } from "@/features/treatments/format";
import { isSign } from "@/domain/diary/diary";
import type { Meal } from "@/domain/feeding/feeding";
import { momentOf, rhythmOf, routineKind } from "@/domain/routines/routines";
import { foodKinds } from "@/features/feeding/labels";
import { rhythmText, routineTitle } from "@/features/routines/labels";
import { moodLabel } from "@/features/diary/mood";
import { getMessages } from "@/i18n";
import type { MyData } from "@/server/copy";
import { sheetUrl } from "@/server/documents";
import { photoUrl } from "@/server/photos";
import type { Cell, SheetData } from "./workbook";

/** Lo que descarga el dispositivo para armar la copia. */
export type CopyData = {
  sheets: SheetData[];
  /** Fotos: de dónde se bajan y su nombre dentro del ZIP. */
  photos: { src: string; name: string }[];
  /** Documentos: sus hojas y la carpeta donde van. */
  documents: { title: string; petName: string; folder: string; sheets: { isPdf: boolean; src: string }[] }[];
};

/** Fecha con la precisión que se sabe: «2026-12-23», «2026-12» o «2026». */
const dateOf = (iso: string | null, precision: DatePrecision | null = "day") =>
  iso && iso.slice(0, { day: 10, month: 7, year: 4 }[precision ?? "day"]);

/** Convierte lo guardado en hojas con palabras de la app y en la lista de archivos. */
export function copyData(
  data: MyData,
  person: { name: string | null; email: string | null; timeZone: string },
  /** Fotos que tienen la imagen completa; las más antiguas solo tienen la grande. */
  hasOriginal: (photoPath: string) => boolean,
  now: Date,
): CopyData {
  const t = getMessages().account.data.copy;
  const profile = getMessages().animalProfile;
  const health = getMessages().health;
  const care = getMessages().treatments;
  const documents = getMessages().documents;
  const conditions = getMessages().conditions;
  const visitTexts = getMessages().visits;
  const today = toIsoDate(todayIn(person.timeZone, now));

  const names = new Map(data.animals.map((animal) => [animal.id, animal.name]));
  const nameOf = (animalId: string) => names.get(animalId) ?? "";
  // Dos mascotas con el mismo nombre no comparten carpeta.
  const folders = new Map<string, string>();
  const unique = uniqueNames();
  for (const animal of data.animals) folders.set(animal.id, unique(slug(animal.name)));
  const folderOf = (animalId: string) => folders.get(animalId) ?? "";

  const day = (instant: string) => toIsoDate(todayIn(person.timeZone, new Date(instant)));
  const moment = (instant: string | null, zone = person.timeZone) => {
    if (!instant) return null;
    const { date, time } = localParts(instant, zone);
    return `${date} ${time}`;
  };
  const records = (kind: "vaccine" | "parasite" | "weight" | "note" | "visit") => data.records.filter((record) => record.kind === kind);
  const medications = new Map(data.treatments.map((item) => [item.id, item]));
  const sheet = (key: keyof typeof t.sheets, rows: Cell[][]): SheetData => ({ ...t.sheets[key], rows });

  const uniquePhoto = uniqueNames();
  const photos = data.photos.map((photo) => {
    const path = `${photo.animal_id}/${photo.id}`;
    const taken = photo.taken_on ?? day(photo.created_at);
    const name = `${uniquePhoto(`${t.folders.photos}/${folderOf(photo.animal_id)}/${taken}`)}.webp`;
    return {
      src: photoUrl(path, hasOriginal(path) ? "original" : "grande"),
      id: photo.id,
      name,
      row: [
        nameOf(photo.animal_id),
        photo.taken_on,
        day(photo.created_at),
        photo.milestone && photo.milestone_number ? milestoneLabel({ kind: photo.milestone, number: photo.milestone_number }) : null,
        name,
      ],
    };
  });
  const uniqueDocument = uniqueNames();
  const papers = data.documents.map((item) => {
    const title = item.title ?? defaultTitle(item.kind, item.issued_precision === "day" ? item.issued_on : null, today);
    return {
      title,
      petName: nameOf(item.animal_id),
      folder: uniqueDocument(`${t.folders.documents}/${folderOf(item.animal_id)}/${slug(title)}`),
      sheets: item.sheets.map(({ id, isPdf }) => ({
        isPdf,
        src: sheetUrl(item.animal_id, id, isPdf ? "archivo.pdf" : "hoja.webp"),
      })),
      row: [
        nameOf(item.animal_id),
        title,
        documents.kinds[item.kind],
        dateOf(item.issued_on, item.issued_precision),
        item.provider,
        day(item.created_at),
        item.sheets.length,
      ],
    };
  });

  return {
    sheets: [
      sheet("account", [[person.name, person.email, person.timeZone, today]]),
      sheet(
        "pets",
        data.animals.map((animal) => [
          animal.name,
          animal.taxon.common_name_es,
          animal.breed,
          isPetColor(animal.color) ? getMessages().looks.colors[animal.color] : null,
          lookName(animal.taxon.slug, animal.looks_like),
          animal.sex && profile.sexValues[animal.sex],
          animal.sterilized && profile.sterilizedValues[animal.sterilized],
          dateOf(animal.birth_date, animal.birth_date_precision),
          animal.arrived_on,
          animal.distinguishing_marks,
          animal.handling_notes,
          animal.health_alerts,
          animal.no_conditions_on,
          animal.microchip,
          t.petStatus[animal.status],
          dateOf(animal.deceased_on, animal.deceased_precision),
          animal.farewell_words,
          animal.archived_at && day(animal.archived_at),
        ]),
      ),
      sheet(
        "contacts",
        data.contacts.map((contact) => [nameOf(contact.animal_id), contact.position, contact.name, contact.relation, contact.phone]),
      ),
      sheet(
        "vaccines",
        records("vaccine").map((record) => [
          nameOf(record.animal_id),
          record.vaccine?.vaccine_name ?? null,
          listParts((record.vaccine?.components ?? []).filter((part): part is VaccinePart => part in vaccineParts)) || null,
          dateOf(record.occurred_on, record.occurred_precision),
          record.vaccine?.next_due_on ?? null,
          record.vaccine?.next_due_on ? t.nextDueOrigin[record.vaccine.next_due_suggested ? "suggested" : "own"] : null,
          record.vaccine?.administered_by ?? null,
          record.note,
          t.recordStatus[record.status],
        ]),
      ),
      sheet(
        "parasites",
        // Un renglón por cada cosa de la que protege: cada una lleva su fecha.
        records("parasite").flatMap(({ parasite, ...record }) =>
          parasiteTargets.flatMap((target) => {
            const item = parasite?.targets.find((one) => one.target === target);
            if (!parasite || !item) return [];
            return [
              [
                nameOf(record.animal_id),
                record.occurred_on,
                isParasiteForm(parasite.form) ? health.parasites.formNames[parasite.form] : null,
                parasite.product,
                targetsText([{ target }]),
                item.next_due_on,
                item.next_due_on ? t.nextDueOrigin[item.next_due_suggested ? "suggested" : "own"] : null,
                record.note,
                t.recordStatus[record.status],
              ],
            ];
          }),
        ),
      ),
      sheet(
        "vets",
        data.vets.map((vet) => [
          vet.name,
          vet.clinic,
          vet.phone,
          vet.hours,
          vet.address,
          vet.handles_emergencies ? t.yes : null,
          vet.habitual.map((item) => nameOf(item.animal_id)).join(", ") || null,
        ]),
      ),
      sheet(
        "visits",
        data.visits.map((visit) => [
          nameOf(visit.animal_id),
          visit.scheduled_on,
          visit.scheduled_time?.slice(0, 5) ?? null,
          visitTexts.reasons[visit.reason],
          visit.detail,
          visit.veterinarian_name,
          visit.questions.join("\n") || null,
          visitTexts.status[visit.status],
        ]),
      ),
      sheet(
        "consults",
        records("visit").map(({ visit, ...record }) => [
          nameOf(record.animal_id),
          dateOf(record.occurred_on, record.occurred_precision),
          visit && visitTexts.reasons[visit.reason],
          visit?.detail ?? null,
          visit?.attended_by ?? null,
          visit?.instructions ?? null,
          visit?.questions.map((question, index) => [question, visit.answers[index]].filter(Boolean).join("\n")).join("\n\n") || null,
          t.recordStatus[record.status],
        ]),
      ),
      sheet(
        "treatments",
        data.treatments.map((item) => {
          const schedule = {
            doseAmount: Number(item.dose_amount),
            doseUnit: item.dose_unit,
            doseUnitOther: item.dose_unit_other,
            schedule: item.schedule,
            intervalHours: item.interval_hours,
            times: item.times.map((time) => time.slice(0, 5)),
            weekdays: item.weekdays,
          };
          return [
            nameOf(item.animal_id),
            item.medication,
            formatDose(schedule.doseAmount, schedule.doseUnit, schedule.doseUnitOther),
            formatSchedule(schedule),
            item.route && care.routesLower[item.route]!,
            item.starts_at_local.slice(0, 10),
            lastCivilDay({
              startsAtLocal: item.starts_at_local,
              endsBeforeLocal: item.ends_before_local,
              durationDays: item.duration_days,
            }),
            item.prescribed_by,
            item.instructions,
            t.treatmentStatus[item.status],
          ];
        }),
      ),
      sheet(
        "doses",
        data.doses.map((dose) => {
          const treatment = medications.get(dose.treatment_id);
          return [
            nameOf(dose.animal_id),
            treatment?.medication ?? null,
            moment(dose.scheduled_at, treatment?.time_zone),
            t.doseStatus[dose.status],
            moment(dose.given_at, treatment?.time_zone),
            dose.skip_reason && care.detail.skipReasons[dose.skip_reason],
            dose.extra ? t.yes : null,
            dose.note,
          ];
        }),
      ),
      sheet(
        "weights",
        records("weight").map((record) => [
          nameOf(record.animal_id),
          dateOf(record.occurred_on, record.occurred_precision),
          record.weight && Number(record.weight.value),
          record.weight && health.units[record.weight.unit],
          record.weight && health.methods[record.weight.method],
          record.note,
          t.recordStatus[record.status],
        ]),
      ),
      sheet(
        "notes",
        records("note").map((record) => [
          nameOf(record.animal_id),
          dateOf(record.occurred_on, record.occurred_precision),
          record.note,
          t.recordStatus[record.status],
        ]),
      ),
      sheet(
        "conditions",
        data.conditions.map((item) => {
          const isCondition = item.kind === "condition";
          return [
            nameOf(item.animal_id),
            conditions.kinds[item.kind],
            item.name,
            isCondition ? conditions.form.sources[item.suspected ? "me" : "vet"] : null,
            isCondition ? conditions.form.states[item.resolved ? "past" : "now"] : null,
            item.on_medication ? t.yes : null,
            dateOf(item.since_on, item.since_precision),
            item.veterinarian_name,
            item.note,
            t.recordStatus[item.status],
          ];
        }),
      ),
      sheet(
        "diary",
        data.diary.map((entry) => [
          nameOf(entry.animal_id),
          moment(entry.occurred_at),
          entry.mood && moodLabel(entry.mood, data.animals.find((animal) => animal.id === entry.animal_id)?.sex ?? null),
          entry.signs.map((sign) => (isSign(sign) ? getMessages().diary.signs[sign] : sign)).join(", "),
          entry.note,
          photos.find((photo) => photo.id === entry.photo_id)?.name ?? null,
          t.recordStatus[entry.status],
        ]),
      ),
      sheet(
        "feeding",
        data.feeding.map((plan) => [
          nameOf(plan.animal_id),
          foodKinds([plan.kind, ...plan.mixed_with], data.animals.find((animal) => animal.id === plan.animal_id)?.taxon.care_group ?? ""),
          plan.food,
          plan.portion,
          plan.times.map((time) => time.slice(0, 5)).join(", ") || null,
          plan.remind ? t.yes : null,
          plan.by_vet ? t.yes : null,
          plan.avoid.join(", ") || null,
          plan.started_on,
          plan.ended_on,
          plan.change_reason,
          t.recordStatus[plan.status],
        ]),
      ),
      sheet(
        "routines",
        data.routines.map((item) => [
          item.animals.map((animal) => nameOf(animal.animal_id)).join(", "),
          routineTitle({ kind: routineKind(item.kind), name: item.name }),
          rhythmText(rhythmOf(item)),
          item.at_times.map((time) => time.slice(0, 5)).join(", ") || null,
          item.starts_on,
          item.last_done_on,
          item.remind ? t.yes : null,
          t.recordStatus[item.status],
        ]),
      ),
      sheet(
        "walks",
        data.walks.map((walk) => [
          walk.animals.map((animal) => nameOf(animal.animal_id)).join(", "),
          moment(walk.started_at),
          Math.max(1, Math.round(walk.duration_seconds / 60)),
          t.recordStatus[walk.status],
        ]),
      ),
      sheet(
        "meals",
        data.meals.map((mark) => [nameOf(mark.plan.animal_id), mark.day, mark.at_time.slice(0, 5), mark.plan.food]),
      ),
      sheet(
        "chores",
        data.chores.map((mark) => [
          mark.routine.animals.map((animal) => nameOf(animal.animal_id)).join(", "),
          routineTitle({ kind: routineKind(mark.routine.kind), name: mark.routine.name }),
          mark.day,
          mark.moment === "day" ? null : getMessages().routines.moments[momentOf(mark.moment) as Meal],
        ]),
      ),
      sheet("photos", photos.map((photo) => photo.row)),
      sheet("documents", papers.map((paper) => paper.row)),
    ],
    photos: photos.map(({ src, name }) => ({ src, name })),
    documents: papers.map(({ title, petName, folder, sheets }) => ({ title, petName, folder, sheets })),
  };
}

/** «michi», «michi-2», «michi-3»… */
function uniqueNames() {
  const used = new Map<string, number>();
  return (name: string) => {
    const times = (used.get(name) ?? 0) + 1;
    used.set(name, times);
    return times === 1 ? name : `${name}-${times}`;
  };
}
