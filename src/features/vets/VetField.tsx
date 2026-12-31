"use client";

import { createContext, type ReactNode, use } from "react";
import { Combobox, type Suggestion } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import type { Veterinarian } from "@/server/veterinarians";
import { vetIcon } from "./vet-view";

const NamesContext = createContext<readonly Suggestion[]>([]);

/** Pone los veterinarios guardados al alcance de los formularios de la pantalla. */
export function VetNames({ vets, children }: { vets: readonly Veterinarian[]; children: ReactNode }) {
  return (
    <NamesContext value={vets.map((vet) => ({ value: vet.name, detail: vet.clinic ?? vet.hours ?? undefined, icon: vetIcon(vet) }))}>
      {children}
    </NamesContext>
  );
}

/** Los nombres de los guardados, para ofrecerlos con un toque. */
export const useVetNames = () => use(NamesContext).map((item) => (typeof item === "string" ? item : item.value));

/** «Clínica o veterinario»: sugiere los guardados; uno nuevo se recuerda al guardar el registro. */
export function VetField(props: {
  id: string;
  name: string;
  defaultValue?: string;
  placeholder?: string;
  onValueChange?: (value: string) => void;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
}) {
  const t = getMessages().vets.field;
  return (
    <Combobox
      {...props}
      maxLength={120}
      suggestions={use(NamesContext)}
      heading={t.heading}
      offerNew={{ label: t.use, detail: t.remember }}
    />
  );
}
