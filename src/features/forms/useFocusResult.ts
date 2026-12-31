"use client";

import { type RefObject, useEffect } from "react";
import type { FormResult } from "./FormMessage";

/**
 * Tras enviar, lleva el foco a donde está la respuesta: al primer campo con
 * error o, si no hay, al mensaje general. Así lectores de pantalla y teclado
 * no se quedan en el botón sin saber qué pasó (WCAG 3.3.1, 4.1.3).
 */
export function useFocusResult(formRef: RefObject<HTMLFormElement | null>, state: Pick<FormResult, "status">) {
  useEffect(() => {
    if (state.status === "idle") return;
    const form = formRef.current;
    if (!form) return;
    // Lo que está en una parte cerrada de una frase no puede recibir el foco: ahí va su pastilla.
    const invalid =
      [...form.querySelectorAll<HTMLElement>('[aria-invalid="true"], [data-invalid]')].find((field) => !field.closest("[hidden]")) ??
      form.querySelector<HTMLElement>("[data-wrong]");
    const message = form.querySelector<HTMLElement>("[data-form-message]");
    (invalid ?? message)?.focus();
  }, [formRef, state]);
}
