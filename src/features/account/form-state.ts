/** Resultado de los formularios de Cuenta, compartido entre servidor y cliente. */
export type AccountFormState<Field extends string> = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<Field, string>>;
};

export type ProfileFormState = AccountFormState<"name" | "timeZone">;
export type PasswordFormState = AccountFormState<"current" | "password" | "confirm">;
export type DeletionFormState = AccountFormState<"password" | "word">;
/** Acción de un solo botón: null si salió bien, o el mensaje de error. */
export type ActionError = string | null;
