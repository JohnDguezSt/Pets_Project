"use client";

import { type ReactNode, useState } from "react";
import { FormField } from "@/design-system/patterns";
import { Checkbox, Combobox, Input, RadioGroup, Select } from "@/design-system/primitives";
import { breedKind } from "@/domain/animals/breed";
import { LooksFields } from "@/features/characters/LooksFields";
import { fullField } from "@/features/forms/FormShell";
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
  remembered = false,
  split,
}: {
  /** Prefijo de los ids, único por formulario. */
  uid: string;
  values: Pick<AnimalFormValues, "name" | "taxonChoice" | "taxonListed" | "uncertain" | "breed" | "color" | "looksLike">;
  errors: Partial<Record<KindField, string>>;
  catalog: SpeciesCatalog;
  /** Quien ya no está: se pregunta en pasado. */
  remembered?: boolean;
  /** Quién es y cómo es, en dos grupos; el segundo espera a que haya especie. */
  split?: (who: ReactNode, how: ReactNode | null) => ReactNode;
}) {
  const t = getMessages().animalForm;
  const past = getMessages().farewell.remember;
  const id = (name: string) => `${uid}${name}`;
  const [species, setSpecies] = useState(values.taxonChoice ?? "");
  const [listedTaxon, setListedTaxon] = useState(values.taxonListed ?? "");
  const [name, setName] = useState(values.name ?? "");
  const [breedText, setBreedText] = useState(values.breed ?? "");
  const [breedLeft, setBreedLeft] = useState(true);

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
  const saved = species === values.taxonChoice;
  // Su personaje sale también de la lista larga: un hámster o una tortuga.
  const listedSlug = catalog.groups.flatMap((group) => group.taxa).find((taxon) => taxon.id === listedTaxon)?.slug;
  const looksSpecies = listed ? (listedSlug ?? "") : speciesSlug;
  const sameLooks = saved && (!listed || listedTaxon === values.taxonListed);
  const chooseSpecies = (value: string) => {
    setSpecies(value);
    setBreedText(value === values.taxonChoice ? (values.breed ?? "") : "");
  };

  const who = (
    <>
      <FormField
        id={id("name")}
        label={t.name}
        hint={remembered ? past.nameHint : undefined}
        error={errors.name}
        required
      >
        {(control) => (
          <Input {...control} name="name" autoComplete="off" maxLength={60} placeholder={t.nameExample} defaultValue={values.name} onChange={(event) => setName(event.target.value)} />
        )}
      </FormField>

      <div className={fullField}>
        <RadioGroup
          id={id("taxon")}
          name="taxon"
          legend={remembered ? past.species : t.species}
          appearance="chips"
          tiles
          options={speciesOptions}
          defaultValue={values.taxonChoice}
          error={listed ? undefined : errors.taxon}
          onValueChange={chooseSpecies}
          required
        />
      </div>
      {listed ? (
        <FormField id={id("taxon_listed")} label={t.speciesList} error={errors.taxon} required>
          {(control) => (
            <Select
              {...control}
              name="taxon_listed"
              defaultValue={values.taxonListed ?? ""}
              placeholder={t.speciesListPlaceholder}
              onValueChange={setListedTaxon}
              options={catalog.groups.map((group) => ({
                label: group.name,
                options: group.taxa.map((taxon) => ({ value: taxon.id, label: taxon.name })),
              }))}
            />
          )}
        </FormField>
      ) : null}
    </>
  );
  const how = (
    <>
      {breed === "none" ? (
        species ? null : (
          <FormField id={id("breed_wait")} label={<OptionalLabel>{t.breedLabels.breed}</OptionalLabel>}>
            {(control) => <Input {...control} disabled placeholder={t.breedWait} />}
          </FormField>
        )
      ) : (
        <div key={species} className="enter" onFocus={() => setBreedLeft(false)} onBlur={() => setBreedLeft(true)}>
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
                defaultValue={saved ? values.breed : undefined}
                onValueChange={setBreedText}
              />
            )}
          </FormField>
        </div>
      )}
      <Checkbox
        id={id("taxon_uncertain")}
        name="taxon_uncertain"
        label={t.uncertain}
        className={styles.uncertain}
        defaultChecked={values.uncertain}
      />
      {species && !remembered ? (
        <LooksFields
          key={`${looksSpecies}-looks`}
          uid={uid}
          species={looksSpecies}
          breed={breedText}
          // Mientras se escribe la raza no se pregunta a cuál se parece.
          settled={breedLeft || breedSuggestions.includes(breedText)}
          name={name.trim()}
          color={sameLooks ? values.color : undefined}
          looksLike={sameLooks ? values.looksLike : undefined}
        />
      ) : null}
    </>
  );
  return split ? (
    split(who, species ? how : null)
  ) : (
    <>
      {who}
      {how}
    </>
  );
}

/** «Raza · Opcional»: la marca va dentro de la etiqueta, en peso normal. */
export function OptionalLabel({ children }: { children: string }) {
  return (
    <>
      {children} <span className={styles.optional}>{getMessages().ui.optional}</span>
    </>
  );
}
