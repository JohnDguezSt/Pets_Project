"use client";

import { useState } from "react";
import { getMessages } from "@/i18n";
import { PasswordField } from "./Fields";

/** Contraseña nueva y su confirmación. Avisa si no coinciden al salir del segundo campo; el servidor lo vuelve a revisar. */
export function PasswordPair({ label, errors }: { label?: string; errors?: { password?: string; confirm?: string } }) {
  const t = getMessages().auth;
  const [differs, setDiffers] = useState(false);
  const check = (field: HTMLInputElement) => {
    const first = field.form?.elements.namedItem("password");
    return first instanceof HTMLInputElement && field.value !== "" && first.value !== field.value;
  };
  return (
    <>
      <PasswordField kind="new" label={label} error={errors?.password} />
      <PasswordField
        kind="confirm"
        name="confirm"
        label={t.fields.confirmPassword}
        error={differs ? t.validation.passwordsDiffer : errors?.confirm}
        onBlur={(event) => {
          const field = event.currentTarget;
          const update = () => setDiffers(check(field));
          // Si salió por tocar algo (el botón de enviar), el aviso espera al clic: antes lo movería y el toque se perdería.
          if (document.querySelector(":active")) document.addEventListener("click", update, { once: true });
          else update();
        }}
        onInput={(event) => {
          if (differs) setDiffers(check(event.currentTarget));
        }}
      />
    </>
  );
}
