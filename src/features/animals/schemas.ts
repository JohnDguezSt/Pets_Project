import { z } from "zod";
import type { CivilDate } from "@/domain/animals/age";
import { parseCivilDate, toIsoDate } from "@/domain/animals/age";
import { isDogLook } from "@/domain/animals/character";
import { isPetColor } from "@/domain/animals/color";
import { isValidMicrochip, normalizeMicrochip } from "@/domain/animals/microchip";
import { getMessages } from "@/i18n";
import { type AnimalFormValues, BREED_MAX, CONTACT_MAX, CONTACTS, HANDLING_MAX, MARKS_MAX, OTHER_SPECIES } from "./form-state";

const v = getMessages().animalForm.validation;

const MIN_YEAR = 1900;

const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .enum(values)
    .optional()
    .catch(undefined);

/**
 * Convierte lo enviado en los datos de un animal. `today` es la
 * fecha civil de la persona en su zona horaria; la base vuelve a comprobar
 * que la fecha no sea futura.
 */
const nameSchema = z
  .string({ error: v.nameRequired })
  .trim()
  .min(1, v.nameRequired)
  .max(60, v.nameTooLong)
  // Sin caracteres de control (la base también lo exige).
  .refine((value) => !/\p{Cc}/u.test(value), v.nameInvalid);

const breedSchema = z
  .string()
  .trim()
  .max(BREED_MAX, v.breedTooLong)
  .refine((value) => !/\p{Cc}/u.test(value), v.textInvalid);

// Los formularios envían los saltos de línea como \r\n; se guardan como \n.
const paragraphs = (max: number, tooLong: string) =>
  z
    .string()
    .transform((value) => value.replace(/\r\n?/g, "\n").trim())
    .refine((value) => value.length <= max, tooLong)
    .refine((value) => !/\p{Cc}/u.test(value.replaceAll("\n", "")), v.textInvalid);
const marksSchema = paragraphs(MARKS_MAX, v.marksTooLong);

const handlingSchema = paragraphs(HANDLING_MAX, v.handlingTooLong);

const contactLine = (max: number) =>
  z
    .string()
    .trim()
    .max(max, v.contactTooLong)
    .refine((value) => !/\p{Cc}/u.test(value), v.textInvalid);
const contactSchema = {
  name: contactLine(CONTACT_MAX.name).refine(Boolean, v.contactName),
  relation: contactLine(CONTACT_MAX.relation),
  phone: contactLine(CONTACT_MAX.phone).refine((value) => /^[0-9+*#() .-]*\d[0-9+*#() .-]*$/.test(value), v.contactPhone),
};

const microchipSchema = z
  .string()
  .transform(normalizeMicrochip)
  .refine((value) => !value || isValidMicrochip(value), v.microchipInvalid);

export function animalSchema(today: CivilDate) {
  const todayIso = toIsoDate(today);

  return z
    .object({
      // El nombre se valida dentro de transform para informar todos los errores a la vez.
      name: z.string().optional(),
      taxonChoice: z.string().optional(),
      taxonListed: z.string().optional(),
      uncertain: z.boolean(),
      sex: optionalEnum(["female", "male", "unknown"] as const),
      sterilized: optionalEnum(["yes", "no", "unknown"] as const),
      birthPrecision: z.enum(["unknown", "year", "month", "day"]).catch("unknown"),
      birthDay: z.string().optional(),
      birthMonth: z.string().optional(),
      birthYear: z.string().optional(),
      arrivedOn: z.string().optional(),
      celebrateMonths: z.boolean().optional(),
      breed: z.string().optional(),
      color: z.string().optional(),
      looksLike: z.string().optional(),
      marks: z.string().optional(),
      microchip: z.string().optional(),
      handling: z.string().optional(),
      contacts: z
        .array(z.object({ name: z.string().optional(), relation: z.string().optional(), phone: z.string().optional() }))
        .max(CONTACTS.length)
        .optional(),
    })
    .transform((input, ctx) => {
      const name = nameSchema.safeParse(input.name);
      if (!name.success) {
        ctx.addIssue({ code: "custom", path: ["name"], message: name.error.issues[0]!.message });
      }

      const taxon = input.taxonChoice === OTHER_SPECIES ? input.taxonListed : input.taxonChoice;
      const taxonId = z.uuid().safeParse(taxon);
      if (!taxonId.success) {
        ctx.addIssue({ code: "custom", path: ["taxon"], message: v.speciesRequired });
      }

      let birthDate: string | null = null;
      const precision = input.birthPrecision === "unknown" ? null : input.birthPrecision;
      if (precision) {
        const year = input.birthYear?.trim() ?? "";
        const month = input.birthMonth ?? "";
        if (precision === "day") {
          if (!parseCivilDate(input.birthDay)) {
            ctx.addIssue({ code: "custom", path: ["birth"], message: v.birthDateRequired });
          } else {
            birthDate = input.birthDay!;
          }
        } else if (!/^\d{4}$/.test(year)) {
          ctx.addIssue({ code: "custom", path: ["birth"], message: v.birthYearRequired });
        } else if (precision === "month" && !/^(0?[1-9]|1[0-2])$/.test(month)) {
          ctx.addIssue({ code: "custom", path: ["birth"], message: v.birthMonthRequired });
        } else {
          const mm = precision === "month" ? month.padStart(2, "0") : "01";
          birthDate = `${year}-${mm}-01`;
        }

        if (birthDate) {
          if (Number(birthDate.slice(0, 4)) < MIN_YEAR) {
            ctx.addIssue({ code: "custom", path: ["birth"], message: v.birthTooOld });
          } else if (birthDate > todayIso) {
            ctx.addIssue({ code: "custom", path: ["birth"], message: v.birthFuture });
          }
        }
      }

      const arrivedOn = input.arrivedOn || null;
      if (arrivedOn) {
        const arrived = parseCivilDate(arrivedOn);
        if (!arrived || arrived.year < MIN_YEAR || arrivedOn > todayIso) {
          ctx.addIssue({ code: "custom", path: ["arrived"], message: v.arrivedInvalid });
        }
      }

      const breed = breedSchema.safeParse(input.breed ?? "");
      const marks = marksSchema.safeParse(input.marks ?? "");
      const microchip = microchipSchema.safeParse(input.microchip ?? "");
      const handling = handlingSchema.safeParse(input.handling ?? "");
      for (const [path, result] of Object.entries({ breed, marks, microchip, handling })) {
        if (!result.success) {
          ctx.addIssue({ code: "custom", path: [path], message: result.error.issues[0]!.message });
        }
      }

      // Un contacto vacío no cuenta; el que se empezó necesita nombre y teléfono.
      const contacts = input.contacts?.flatMap((contact, index) => {
        if (!Object.values(contact).some((value) => value?.trim())) return [];
        const parts = {
          name: contactSchema.name.safeParse(contact.name ?? ""),
          relation: contactSchema.relation.safeParse(contact.relation ?? ""),
          phone: contactSchema.phone.safeParse(contact.phone ?? ""),
        };
        for (const [part, result] of Object.entries(parts)) {
          if (!result.success) {
            ctx.addIssue({ code: "custom", path: [`contact${index + 1}_${part}`], message: result.error.issues[0]!.message });
          }
        }
        return [{ name: parts.name.data ?? "", relation: parts.relation.data || null, phone: parts.phone.data ?? "" }];
      });

      return {
        name: name.data ?? "",
        taxonId: taxonId.data ?? "",
        taxonCertainty: input.uncertain ? ("uncertain" as const) : ("certain" as const),
        sex: input.sex ?? null,
        sterilized: input.sterilized ?? null,
        birthDate: birthDate,
        birthDatePrecision: birthDate && precision ? precision : null,
        /** undefined = el formulario no lo preguntó (alta): no se cambia. */
        arrivedOn: input.arrivedOn === undefined ? undefined : arrivedOn,
        celebrateMonths: input.celebrateMonths,
        breed: breed.data || null,
        // Se eligen de una lista: cualquier otra cosa no se guarda.
        color: isPetColor(input.color) ? input.color : null,
        looksLike: isDogLook(input.looksLike) ? input.looksLike : null,
        marks: marks.data || null,
        microchip: microchip.data || null,
        /** undefined = el formulario no lo preguntó (alta): no se cambia. */
        handling: input.handling === undefined ? undefined : handling.data || null,
        contacts,
      };
    });
}

export type AnimalInput = z.output<ReturnType<typeof animalSchema>>;

/** Lee el formulario tal como llegó, sin interpretarlo. */
export function readAnimalForm(formData: FormData): AnimalFormValues {
  const text = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : undefined;
  };
  // «Omitir este paso» guarda sin señas ni microchip.
  const skipped = formData.has("skip_identity");
  return {
    name: text("name"),
    taxonChoice: text("taxon"),
    taxonListed: text("taxon_listed"),
    uncertain: formData.get("taxon_uncertain") === "on",
    sex: text("sex"),
    birthPrecision: text("birth_precision"),
    birthDay: text("birth_day"),
    birthMonth: text("birth_month"),
    birthYear: text("birth_year"),
    sterilized: text("sterilized"),
    arrivedOn: text("arrived_on"),
    celebrateMonths: formData.has("celebrate_months_asked") ? formData.get("celebrate_months") === "on" : undefined,
    breed: text("breed"),
    color: text("color"),
    looksLike: text("looks_like"),
    marks: skipped ? undefined : text("marks"),
    microchip: skipped ? undefined : text("microchip"),
    microchipSeen: text("microchip_seen"),
    handling: text("handling"),
    contacts: formData.has("contacts_asked")
      ? CONTACTS.map((n) => ({ name: text(`contact${n}_name`), relation: text(`contact${n}_relation`), phone: text(`contact${n}_phone`) }))
      : undefined,
  };
}
