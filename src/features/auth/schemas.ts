import { z } from "zod";
import { getMessages } from "@/i18n";

const v = getMessages().auth.validation;

/** Límite de bcrypt (Supabase Auth): más allá de 72 bytes se ignora. */
const PASSWORD_MAX = 72;
export const PASSWORD_MIN = 8;

const email = z
  .string({ error: v.emailRequired })
  .trim()
  .min(1, v.emailRequired)
  .max(254, v.emailInvalid)
  .pipe(z.email({ error: v.emailInvalid }));

export const newPassword = z
  .string({ error: v.passwordRequired })
  .min(1, v.passwordRequired)
  .min(PASSWORD_MIN, v.passwordTooShort)
  .refine((value) => new TextEncoder().encode(value).length <= PASSWORD_MAX, v.passwordTooLong);

export const signInSchema = z.object({
  email,
  password: z.string({ error: v.passwordRequired }).min(1, v.passwordRequired).max(PASSWORD_MAX * 4),
});

/** La contraseña escrita dos veces: evita quedarse fuera por un error de dedo. */
const passwordPair = { password: newPassword, confirm: z.string({ error: v.confirmRequired }).min(1, v.confirmRequired) };
const samePassword = (value: { password: string; confirm: string }) => value.password === value.confirm;
const differ = { path: ["confirm"], error: v.passwordsDiffer };

export const signUpSchema = z
  .object({
    email,
    ...passwordPair,
    // Zona IANA del navegador; si no es válida, la base de datos la descarta.
    timeZone: z.string().max(64).optional(),
  })
  .refine(samePassword, differ);

export const resetRequestSchema = z.object({ email });

export const newPasswordSchema = z.object(passwordPair).refine(samePassword, differ);

/** Para qué se pidió el enlace: alta de cuenta o recuperación de contraseña. */
export const linkPurposeSchema = z.enum(["alta", "recuperacion"]);
export type LinkPurpose = z.infer<typeof linkPurposeSchema>;

/**
 * Dos formatos de enlace, según la plantilla de correo:
 * - Plantillas propias: `token_hash` + `type` (funciona en cualquier navegador).
 * - Plantillas por defecto de Supabase: `code` (PKCE; mismo navegador en que se pidió).
 */
export const confirmSchema = z.union([
  z.object({ tokenHash: z.string().min(1).max(256), type: z.enum(["email", "recovery"]) }),
  z.object({ code: z.string().min(1).max(256), purpose: linkPurposeSchema }),
]);
