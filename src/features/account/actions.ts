"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { COLOR_THEMES, type ColorTheme } from "@/domain/account/color-themes";
import { authErrorMessage } from "@/features/auth/error-message";
import { newPassword } from "@/features/auth/schemas";
import { getMessages } from "@/i18n";
import {
  getMyAccount,
  PARTY_PHOTO_SIZES,
  removePartyPhotoFiles,
  updateMyAccount,
  uploadPartyPhoto,
} from "@/server/account";
import { getMyTimeZone } from "@/server/animals";
import { getCurrentUser, requireUser } from "@/server/auth";
import { deleteMyAccount } from "@/server/delete-account";
import { parsePhotoCrop, processPhoto } from "@/server/photo-processing";
import { createSupabaseServerClient } from "@/server/supabase";
import type { ActionError, DeletionFormState, PasswordFormState, ProfileFormState } from "./form-state";
import { isOfferedTimeZone } from "./time-zones";

const t = getMessages().account;
const formTitle = getMessages().auth.errors.formTitle;

const nameSchema = z
  .string()
  // Sin caracteres de control ni espacios de sobra: la base los rechaza.
  .transform((value) => value.replace(/\p{Cc}/gu, "").trim())
  .refine((value) => [...value].length <= 80, t.profile.nameTooLong);

/** «Guardar cambios» de Perfil. Un nombre vacío lo quita. */
export async function saveProfile(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const user = await requireUser("/cuenta/perfil");
  const name = nameSchema.safeParse(formData.get("name") ?? "");
  if (!name.success) {
    return { status: "error", message: formTitle, fieldErrors: { name: name.error.issues[0]?.message } };
  }
  const saved = await updateMyAccount(user.id, { display_name: name.data || null });
  if (!saved) return { status: "error", message: t.unexpected };
  revalidatePath("/", "layout");
  return { status: "success" };
}

/** Guarda la foto de la persona (encuadrada, sin metadatos) y borra la anterior. Devuelve el error que ve la persona, o null. */
export async function uploadMyPhoto(formData: FormData): Promise<ActionError> {
  const errors = getMessages().animalPhoto.errors;
  const user = await requireUser("/cuenta/perfil");
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return errors.required;

  const photo = await processPhoto(
    Buffer.from(await file.arrayBuffer()),
    parsePhotoCrop(formData.get("crop")),
    PARTY_PHOTO_SIZES,
  );
  if (photo === "empty") return errors.required;
  if (photo === "tooLarge") return errors.tooLarge;
  if (photo === "format") return errors.format;

  const account = await getMyAccount(user.id);
  const photoPath = account && (await uploadPartyPhoto(account.id, photo));
  if (!photoPath) return errors.unexpected;
  if (!(await updateMyAccount(user.id, { photo_path: photoPath }))) {
    await removePartyPhotoFiles(photoPath);
    return errors.unexpected;
  }
  if (account.photo_path) await removePartyPhotoFiles(account.photo_path);
  revalidatePath("/", "layout");
  return null;
}

export async function removeMyPhoto(): Promise<ActionError> {
  const user = await getCurrentUser();
  const account = user && (await getMyAccount(user.id));
  if (!account) return t.unexpected;
  if (!(await updateMyAccount(user.id, { photo_path: null }))) return t.unexpected;
  if (account.photo_path) await removePartyPhotoFiles(account.photo_path);
  revalidatePath("/", "layout");
  return null;
}

/**
 * Cambia la contraseña pidiendo la actual. Entrar de nuevo con ella la
 * comprueba y deja en este dispositivo una sesión recién abierta; al final se
 * cierran todas las demás.
 */
export async function changePassword(_prev: PasswordFormState, formData: FormData): Promise<PasswordFormState> {
  const user = await requireUser("/cuenta/seguridad");
  const current = String(formData.get("current") ?? "");
  const next = newPassword.safeParse(formData.get("password"));
  const confirm = String(formData.get("confirm") ?? "");
  const fieldErrors: PasswordFormState["fieldErrors"] = {};
  if (!current) fieldErrors.current = getMessages().auth.validation.passwordRequired;
  if (!next.success) fieldErrors.password = next.error.issues[0]?.message;
  else if (next.data === current) fieldErrors.password = getMessages().auth.errors.samePassword;
  if (!confirm) fieldErrors.confirm = getMessages().auth.validation.confirmRequired;
  else if (next.success && next.data !== confirm) fieldErrors.confirm = getMessages().auth.validation.passwordsDiffer;
  if (!next.success || Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: formTitle, fieldErrors };
  }
  if (!user.email) return { status: "error", message: t.unexpected };

  const supabase = await createSupabaseServerClient();
  const { error: wrong } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
  if (wrong?.code === "invalid_credentials") {
    return { status: "error", message: formTitle, fieldErrors: { current: t.security.currentWrong } };
  }
  if (wrong) return { status: "error", message: authErrorMessage(wrong.code) };

  const { error } = await supabase.auth.updateUser({ password: next.data });
  if (error?.code === "weak_password" || error?.code === "same_password") {
    return { status: "error", message: formTitle, fieldErrors: { password: authErrorMessage(error.code) } };
  }
  if (error) return { status: "error", message: authErrorMessage(error.code) };

  const { error: stillOpen } = await supabase.auth.signOut({ scope: "others" });
  return { status: "success", message: stillOpen ? t.security.changedOthersOpen : t.security.changed };
}

/** Cierra la sesión en todos los dispositivos menos en este. */
export async function closeOtherSessions(): Promise<ActionError> {
  if (!(await getCurrentUser())) return t.security.sessionsFailed;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut({ scope: "others" });
  return error ? t.security.sessionsFailed : null;
}

/** «Eliminar cuenta». Pide la contraseña y la palabra; al terminar ya no hay sesión. */
export async function deleteAccount(_prev: DeletionFormState, formData: FormData): Promise<DeletionFormState> {
  const user = await requireUser("/cuenta/datos");
  const password = String(formData.get("password") ?? "");
  const word = String(formData.get("word") ?? "").trim().toUpperCase();
  const fieldErrors: DeletionFormState["fieldErrors"] = {};
  if (!password) fieldErrors.password = getMessages().auth.validation.passwordRequired;
  if (word !== t.deletion.word) fieldErrors.word = t.deletion.wordMissing;
  if (fieldErrors.password || fieldErrors.word) return { status: "error", message: formTitle, fieldErrors };
  if (!user.email) return { status: "error", message: t.deletion.failed };

  const problem = await deleteMyAccount(user.email, password);
  switch (problem) {
    case "password":
      return { status: "error", message: formTitle, fieldErrors: { password: t.deletion.passwordWrong } };
    case "shared":
      return { status: "error", message: t.deletion.shared };
    case "files":
      return { status: "error", message: t.deletion.filesLeft };
    case "failed":
      return { status: "error", message: t.deletion.failed };
  }
  // Las pantallas ya visitadas no se quedan en la memoria del navegador.
  revalidatePath("/", "layout");
  redirect("/cuenta-eliminada");
}

/** Combinación de colores de la app. La base solo acepta las de la lista. */
export async function setColorTheme(theme: ColorTheme): Promise<ActionError> {
  const user = await getCurrentUser();
  if (!user || !COLOR_THEMES.includes(theme)) return t.unexpected;
  if (!(await updateMyAccount(user.id, { color_theme: theme }))) return t.unexpected;
  revalidatePath("/", "layout");
  return null;
}

async function savePreference(column: "show_celebrations" | "show_remembrances" | "show_animations", show: boolean): Promise<ActionError> {
  const user = await getCurrentUser();
  if (!user || typeof show !== "boolean") return t.unexpected;
  if (!(await updateMyAccount(user.id, { [column]: show }))) return t.unexpected;
  revalidatePath("/", "layout");
  return null;
}

/** Interruptor «Cumpleaños y festejos» de Avisos. */
export async function setShowCelebrations(show: boolean): Promise<ActionError> {
  return savePreference("show_celebrations", show);
}

/** Interruptor «Recordar a quienes ya no están» de Avisos; apagado de entrada. */
export async function setShowRemembrances(show: boolean): Promise<ActionError> {
  return savePreference("show_remembrances", show);
}

/** Interruptor «Animaciones» de Apariencia. Sin tocarlo, manda lo que pida el dispositivo. */
export async function setShowAnimations(show: boolean): Promise<ActionError> {
  return savePreference("show_animations", show);
}

/** «Tu hora» de Perfil: se guarda al elegirla. */
export async function setTimeZone(timeZone: string): Promise<ActionError> {
  const user = await getCurrentUser();
  if (!user) return t.unexpected;
  if (!isOfferedTimeZone(timeZone) && timeZone !== (await getMyTimeZone(user.id))) return t.profile.timeZoneInvalid;
  if (!(await updateMyAccount(user.id, { time_zone: timeZone }))) return t.unexpected;
  revalidatePath("/", "layout");
  return null;
}
