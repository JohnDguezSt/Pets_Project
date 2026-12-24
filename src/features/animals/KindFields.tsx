"use client";

import { useState } from "react";
import { FormField } from "@/design-system/patterns";
import { Checkbox, Combobox, Input, RadioGroup, Select } from "@/design-system/primitives";
import { breedKind } from "@/domain/animals/breed";
import { getMessages } from "@/i18n";
import type { SpeciesCatalog } from "@/server/animals";
import { type AnimalField, type AnimalFormValues, BREED_MAX, OTHER_SPECIES } from "./form-state";
import { quickPickIcon } from "./species-icon";
import styles from "./AnimalForm.module.css";

type KindField = Extract<AnimalField, "name" | "taxon" | "breed">;

/** Lo obligatorio que falta: nombre y especie. */
export function kindErrors(data: FormData): Partial<Record<KindField, string>> {
  const t = getMessages().animalForm.validation;
  const taxon = String(data.get("taxon") ?? "");
  const errors: Partial<Record<KindField, string>> = {};
  if (!String(data.get("name") ?? "").trim()) errors.name = t.nameRequired;
  if (!taxon || (taxon === OTHER_SPECIES && !data.get("taxon_listed"))) errors.taxon = t.speciesRequired;
  return errors;
}

/** Nombre, especie y raza: al registrar, al editar y al guardar un recuerdo. */
export function KindFields({
  uid,
  values,
  errors,
  catalog,
  hint,
  wide = false,
}: {
  /** Prefijo de los ids, único por formulario. */
  uid: string;
  values: Pick<AnimalFormValues, "name" | "taxonChoice" | "taxonListed" | "uncertain" | "breed">;
  errors: Partial<Record<KindField, string>>;
  catalog: SpeciesCatalog;
  /** Muestra la ayuda del nombre. */
  hint: boolean;
  /** Escritorio en una página: especies en cuadros y la raza siempre a la vista. */
  wide?: boolean;
}) {
  const t = getMessages().animalForm;
  const id = (name: string) => `${uid}${name}`;
  const [species, setSpecies] = useState(values.taxonChoice ?? "");

  const listed = species === OTHER_SPECIES;
  const otherAnimal = catalog.quickPicks.find((taxon) => taxon.slug === "animal");
  const speciesOptions = [
    ...catalog.quickPicks
      .filter((taxon) => taxon !== otherAnimal)
      .map((taxon) => ({
        value: taxon.id,
        label: t.quickLabels[taxon.slug] ?? taxon.name,
        icon: quickPickIcon(taxon.slug),
      })),
    ...(otherAnimal
      ? [{ value: otherAnimal.id, label: t.quickLabels.animal ?? otherAnimal.name, hint: t.otherAnimalHint, tileIcon: "search" as const }]
      : []),
    { value: OTHER_SPECIES, label: t.otherSpecies, hint: t.otherSpeciesHint, tileIcon: "squirrel" as const },
  ];

  // Al cambiar de especie la raza se vacía; si se vuelve a la guardada, reaparece.
  const speciesSlug = catalog.quickPicks.find((taxon) => taxon.id === species)?.slug ?? "";
  const breed = species ? breedKind(speciesSlug) : "none";
  const breedSuggestions = t.breedSuggestions[speciesSlug] ?? [];

  return (
    <>
      <FormField
        id={id("name")}
        label={t.name}
        hint={hint ? t.nameHint : undefined}
        error={errors.name}
        required
      >
        {(control) => (
          <Input {...control} name="name" autoComplete="off" maxLength={60} defaultValue={values.name} />
        )}
      </FormField>

      <RadioGroup
        id={id("taxon")}
        name="taxon"
        legend={t.species}
        appearance="chips"
        tiles={wide}
        options={speciesOptions}
        defaultValue={values.taxonChoice}
        error={listed ? undefined : errors.taxon}
        onValueChange={setSpecies}
        required
      />
      {listed ? (
        <FormField id={id("taxon_listed")} label={t.speciesList} error={errors.taxon} required>
          {(control) => (
            <Select
              {...control}
              name="taxon_listed"
              defaultValue={values.taxonListed ?? ""}
              placeholder={t.speciesListPlaceholder}
              options={catalog.groups.map((group) => ({
                label: group.name,
                options: group.taxa.map((taxon) => ({ value: taxon.id, label: taxon.name })),
              }))}
            />
          )}
        </FormField>
      ) : null}
      <Checkbox id={id("taxon_uncertain")} name="taxon_uncertain" label={t.uncertain} defaultChecked={values.uncertain} />
      {breed === "none" ? (
        wide && !species ? (
          <div className={`${styles.breed} ${styles.wideOnly}`}>
            <FormField id={id("breed_wait")} label={<OptionalLabel>{t.breedLabels.breed}</OptionalLabel>}>
              {(control) => <Input {...control} disabled placeholder={t.breedWait} />}
            </FormField>
          </div>
        ) : null
      ) : (
        <div key={species} className={`${styles.breed} enter`}>
          <FormField
            id={id("breed")}
            label={<OptionalLabel>{t.breedLabels[breed]}</OptionalLabel>}
            hint={breedSuggestions.length > 0 ? t.breedHint : t.varietyHint}
            error={errors.breed}
          >
            {(control) => (
              <Combobox
                {...control}
                name="breed"
                maxLength={BREED_MAX}
                suggestions={breedSuggestions}
                defaultValue={species === values.taxonChoice ? values.breed : undefined}
              />
            )}
          </FormField>
        </div>
      )}
    </>
  );
}

/** «Raza (opcional)»: la marca va dentro de la etiqueta, en peso normal. */
export function OptionalLabel({ children }: { children: string }) {
  return (
    <>
      {children} <span className={styles.optional}>({getMessages().ui.optional})</span>
    </>
  );
}

/** Texto distinto en móvil y en la página de escritorio; solo se ve (y se lee) uno. */
export function ByWidth({ phone, wide }: { phone: string; wide: string }) {
  return (
    <>
      <span className={styles.phoneOnly}>{phone}</span>
      <span className={styles.wideOnly}>{wide}</span>
    </>
  );
}
