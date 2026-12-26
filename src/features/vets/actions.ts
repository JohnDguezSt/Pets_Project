"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMessages } from "@/i18n";
import { listMyAnimals } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { createSupabaseServerClient } from "@/server/supabase";
import { listMyVeterinarians } from "@/server/veterinarians";

const t = getMessages().vets.errors;

export type VetField = "name" | "clinic" | "phone" | "hours" | "address";
export type VetResult = { ok: true } | { ok: false; message: string; fieldErrors?: Partial<Record<VetField, string>> };

const fail = (message: string, fieldErrors?: Partial<Record<VetField, string>>): VetResult => ({ ok: false, message, fieldErrors });

const line = (max: number) =>
  z
    .string()
    .transform((value) => value.trim())
    .pipe(z.string().max(max, t.tooLong(max)).regex(/^\P{Cc}*$/u, t.invalidText));

const input = z.object({
  name: line(120).refine(Boolean, t.nameRequired),
  clinic: line(120),
  phone: line(30).refine((value) => value === "" || (/^[0-9A-Za-z+*#() .,/-]+$/.test(value) && /^[^a-z]*\d/i.test(value)), t.phone),
  hours: line(120),
  address: line(200),
});

/** Agrega (`vetId` nulo) o edita. La base toma la persona de la sesión y rechaza mascotas ajenas. */
export async function saveVeterinarian(vetId: string | null, formData: FormData): Promise<VetResult> {
  if (!(await getCurrentUser())) return fail(t.session);
  const parsed = input.safeParse(
    Object.fromEntries(["name", "clinic", "phone", "hours", "address"].map((field) => [field, String(formData.get(field) ?? "")])),
  );
  const animals = z.array(z.uuid()).max(500).safeParse(formData.getAll("animal"));
  if (!parsed.success) {
    const fieldErrors: Partial<Record<VetField, string>> = {};
    for (const issue of parsed.error.issues) fieldErrors[issue.path[0] as VetField] ??= issue.message;
    return fail(t.review, fieldErrors);
  }
  if (!animals.success || (vetId !== null && !z.uuid().safeParse(vetId).success)) return fail(t.unexpected);

  // El formulario solo muestra a las mascotas activas: las que están en Recuerdos conservan el suyo.
  const [active, vets] = await Promise.all([listMyAnimals(), listMyVeterinarians()]);
  const shown = new Set(active.map((animal) => animal.id));
  const kept = vets.find((vet) => vet.id === vetId)?.animalIds.filter((id) => !shown.has(id)) ?? [];

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("save_veterinarian", {
    // La base admite nulo («nuevo»); los tipos generados no lo dicen.
    p_id: vetId as string,
    p_input: { ...parsed.data, handles_emergencies: formData.get("emergencies") === "on" },
    p_animal_ids: [...animals.data, ...kept],
  });
  if (error?.code === "PT409") return fail(t.review, { name: t.repeated });
  if (error) return fail(error.code === "42501" ? t.gone : t.unexpected);
  refresh();
  return { ok: true };
}

export async function deleteVeterinarian(vetId: string): Promise<VetResult> {
  if (!(await getCurrentUser())) return fail(t.session);
  if (!z.uuid().safeParse(vetId).success) return fail(t.gone);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("delete_veterinarian", { p_id: vetId });
  if (error) return fail(error.code === "42501" ? t.gone : t.unexpected);
  refresh();
  return { ok: true };
}

function refresh() {
  revalidatePath("/veterinarios");
  revalidatePath("/mis-mascotas", "layout");
}
