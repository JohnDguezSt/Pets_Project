"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { FormField } from "@/design-system/patterns";
import { Button, ButtonLink, Combobox, Input, RadioGroup, Select } from "@/design-system/primitives";
import { breedKind } from "@/domain/animals/breed";
import { formatMicrochip, normalizeMicrochip } from "@/domain/animals/microchip";
import { splitAlerts } from "@/domain/conditions/conditions";
import { CountedField } from "@/features/animals/CountedField";
import { type AnimalFormValues, BREED_MAX, MARKS_MAX, OTHER_SPECIES } from "@/features/animals/form-state";
import { OptionalLabel } from "@/features/animals/KindFields";
import { quickPickIcon } from "@/features/animals/species-icon";
import { appendPhoto, type FormPhoto, useFormPhoto } from "@/features/animals/useFormPhoto";
import { LooksFields } from "@/features/characters/LooksFields";
import { type ConditionsData, ConditionsWindow } from "@/features/conditions/ConditionsBoard";
import { conditionLabel } from "@/features/conditions/format";
import { SheetFoot, WindowPage } from "@/features/documents/Sheet";
import { Boxes } from "@/features/forms/Boxes";
import columns from "@/features/forms/Columns.module.css";
import { FormMessage } from "@/features/forms/FormMessage";
import phrase from "@/features/forms/Phrase.module.css";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { VetNames } from "@/features/vets/VetField";
import { getMessages } from "@/i18n";
import type { SpeciesCatalog } from "@/server/animals";
import type { Veterinarian } from "@/server/veterinarians";
import { rememberAnimal, updateMemory } from "./actions";
import { FarewellScene } from "./FarewellScene";
import { DateFields, WordsField } from "./Fields";
import type { FarewellValues } from "./form-state";
import { cleanWords, parseDate, readDateForm } from "./form-values";
import styles from "./MemoryForm.module.css";
import type { MemoryFormState } from "./remember-state";
import type { Them } from "./them";

export type MemoryPet = {
  id: string;
  name: string;
  them: Them;
  icon: IconName;
  photo?: { url: string; /** Para reencuadrarla. */ source: string };
  kind: AnimalFormValues;
  birth: FarewellValues;
  death: FarewellValues;
  health: ConditionsData & { vets: readonly Veterinarian[] };
};

/** A dónde lleva «Elegir su ilustración». */
const LOOKS = "ilustracion";

/** Lo que ya se escribió, para las palomitas y la escena. */
function describe(data: FormData, today: string) {
  const text = (name: string) => String(data.get(name) ?? "").trim();
  const birth = parseDate(readDateForm(data, "birth_"), today).iso?.slice(0, 4) ?? null;
  const death = parseDate(readDateForm(data), today).iso?.slice(0, 4) ?? null;
  return {
    name: text("name"),
    taxon: text("taxon") === OTHER_SPECIES ? text("taxon_listed") : text("taxon"),
    breed: text("breed"),
    color: text("color"),
    birth,
    death,
    words: cleanWords(text("words")),
    sex: text("sex"),
    marks: text("marks"),
    microchip: text("microchip"),
  };
}

/** Lo mismo, a partir de lo guardado. */
const describeValues = ({ kind, birth, death }: Pick<MemoryFormState, "kind" | "birth" | "death">) => ({
  name: kind.name ?? "",
  taxon: (kind.taxonChoice === OTHER_SPECIES ? kind.taxonListed : kind.taxonChoice) ?? "",
  breed: kind.breed ?? "",
  color: kind.color ?? "",
  birth: (birth.day ?? birth.year)?.slice(0, 4) ?? null,
  death: (death.day ?? death.year)?.slice(0, 4) ?? null,
  words: death.words ?? "",
  sex: kind.sex ?? "",
  marks: kind.marks ?? "",
  microchip: kind.microchip ?? "",
});

/**
 * Los datos de quien falleció, en una sola pantalla (maqueta aprobada el 1 ene
 * 2027): «Datos de…», para corregirlos, y «Guardar un recuerdo», de quien nunca
 * estuvo en la app. Solo el nombre y la especie son obligatorios.
 */
export function MemoryForm({ catalog, today, pet }: { catalog: SpeciesCatalog; today: string; /** Sin él, es un recuerdo nuevo. */ pet?: MemoryPet }) {
  const t = getMessages().farewell.remember;
  const farewell = getMessages().farewell;
  const form = getMessages().animalForm;
  const uid = useId();
  const id = (name: string) => `${uid}${name}`;
  const formRef = useRef<HTMLFormElement>(null);
  const [state, dispatch, pending] = useActionState<MemoryFormState, FormData>(pet ? updateMemory.bind(null, pet.id) : rememberAnimal, {
    status: "idle",
    errors: {},
    kind: pet?.kind ?? {},
    birth: pet?.birth ?? { precision: "year" },
    death: pet?.death ?? { precision: "year" },
    attempt: 0,
  });
  useFocusResult(formRef, state);
  const [live, setLive] = useState(() => describeValues(state));
  // Un cuadro después: el calendario y las listas guardan su valor al terminar el evento.
  const refresh = () =>
    requestAnimationFrame(() => {
      if (formRef.current) setLive(describe(new FormData(formRef.current), today));
    });
  const [photo, setPhoto] = useState<FormPhoto | null>(null);
  const picker = useFormPhoto({ source: pet?.photo?.source, name: pet?.name, photo, onPhoto: setPhoto });
  // Desde su altar se llega a elegir la ilustración: el formulario aparece después que la página.
  useEffect(() => {
    if (window.location.hash === `#${LOOKS}`) document.getElementById(LOOKS)?.scrollIntoView({ block: "center" });
  }, []);
  // Mientras se escribe la raza no se pregunta a cuál se parece.
  const [writingBreed, setWritingBreed] = useState(false);
  const [health, setHealth] = useState(false);

  const { errors, kind } = state;
  const shownPhoto = photo?.url ?? pet?.photo?.url;
  const species = [...catalog.quickPicks, ...catalog.groups.flatMap((group) => group.taxa)].find((taxon) => taxon.id === live.taxon)?.slug ?? "";
  const sameSpecies = live.taxon === describeValues(state).taxon;
  const slug = catalog.quickPicks.find((taxon) => taxon.id === live.taxon)?.slug;
  const memory = farewell.memory;
  const back = pet ? { href: `/mis-mascotas/${pet.id}`, label: memory.backToMemory } : { href: "/mis-mascotas/anteriores", label: memory.back };
  const years = live.birth && live.death && live.birth !== live.death ? memory.years(live.birth, live.death) : (live.death ?? live.birth);
  const noted = pet ? [...pet.health.conditions.map(conditionLabel), ...splitAlerts(pet.health.alerts)] : [];
  const wrong = (fields?: object) => Object.values(fields ?? {}).some(Boolean);

  return (
    <>
      <WindowPage
        wide
        sky="night"
        title={pet ? t.editTitle(pet.name) : t.title}
        back={back}
        scene={
          <div className={styles.ground}>
            <div className={styles.scene}>
            <FarewellScene name={live.name} years={years} photo={shownPhoto} icon={(slug && quickPickIcon(slug)) || (pet?.icon ?? "pawPrint")} />
            <Button size="sm" variant="neutral" className={styles.photo} loading={picker.opening} loadingLabel={getMessages().animalPhoto.opening} onClick={picker.start}>
              <Icon name="camera" />
              {shownPhoto ? form.changePhoto : t.photo}
            </Button>
            </div>
          </div>
        }
      >
        <form
          ref={formRef}
          id={id("form")}
          data-unsaved={photo !== null || undefined}
          action={(formData) => {
            appendPhoto(formData, photo);
            dispatch(formData);
          }}
          className={`${phrase.form} ${columns.form}`}
          onChange={refresh}
          onClick={refresh}
          onKeyUp={refresh}
          noValidate
        >
          {pet ? null : <p>{t.text}</p>}
          <FormMessage state={state} />
          {picker.failed ? (
            <p className={`${styles.failed} enterCalm`} role="alert">
              {form.page.photoUnreadable}
            </p>
          ) : null}
          <div key={state.attempt} className={columns.columns}>
            <div className={columns.part}>
              <Boxes
                boxes={[
                  {
                    key: "name",
                    icon: "pawPrint",
                    label: t.name,
                    text: live.name,
                    open: true,
                    invalid: Boolean(errors.kind?.name),
                    panel: (
                      <FormField id={id("name")} label={<span className="visuallyHidden">{t.name}</span>} error={errors.kind?.name}>
                        {(control) => <Input {...control} required name="name" autoComplete="off" maxLength={60} placeholder={form.nameExample} defaultValue={kind.name} />}
                      </FormField>
                    ),
                  },
                  {
                    key: "animal",
                    icon: "search",
                    label: t.species,
                    text: live.taxon,
                    open: true,
                    invalid: Boolean(errors.kind?.taxon ?? errors.kind?.breed),
                    panel: <AnimalFields uid={uid} catalog={catalog} values={kind} errors={errors.kind ?? {}} onWriting={setWritingBreed} />,
                  },
                  species
                    ? {
                        key: "looks",
                        icon: "sparkles",
                        label: t.looks,
                        text: live.color,
                        open: true,
                        optional: true,
                        panel: (
                          <div id={LOOKS} className={styles.looks}>
                            <LooksFields
                              key={species}
                              memory
                              uid={uid}
                              species={species}
                              breed={live.breed}
                              settled={!writingBreed}
                              name={live.name}
                              color={sameSpecies ? kind.color : undefined}
                              looksLike={sameSpecies ? kind.looksLike : undefined}
                            />
                          </div>
                        ),
                      }
                    : null,
                ]}
              />
            </div>
            <div className={columns.part} data-side="end">
              <Boxes
                boxes={[
                  {
                    key: "born",
                    icon: "calendar",
                    label: t.born,
                    text: live.birth ?? "",
                    open: true,
                    optional: true,
                    invalid: wrong(errors.birth),
                    panel: <DateFields boxed uid={uid} prefix="birth_" legend={t.born} values={state.birth} errors={errors.birth} today={today} />,
                  },
                  {
                    key: "died",
                    icon: "calendar",
                    label: t.died,
                    text: live.death ?? "",
                    open: true,
                    optional: true,
                    invalid: wrong({ ...errors.death, words: undefined }),
                    panel: <DateFields boxed uid={uid} legend={t.died} values={state.death} errors={errors.death} today={today} />,
                  },
                  {
                    key: "words",
                    icon: "heart",
                    label: pet ? farewell.form.words(pet.them) : t.words,
                    text: live.words,
                    open: true,
                    optional: true,
                    invalid: Boolean(errors.death?.words),
                    panel: (
                      <WordsField
                        boxed
                        id={id("words")}
                        label={farewell.form.wordsLabel}
                        placeholder={t.wordsPlaceholder}
                        defaultValue={state.death.words}
                        error={errors.death?.words}
                      />
                    ),
                  },
                ]}
              />
            </div>
            <div className={columns.part}>
              <Boxes
                problem={state}
                boxes={[
                  {
                    key: "sex",
                    icon: "venusAndMars",
                    label: t.sex,
                    text: live.sex && live.sex !== "unknown" ? form.sexOptions[live.sex as "female" | "male"] : "",
                    optional: true,
                    quick: true,
                    panel: (
                      <RadioGroup
                        id={id("sex")}
                        name="sex"
                        legend={<span className="visuallyHidden">{t.sex}</span>}
                        appearance="boxes"
                        defaultValue={kind.sex}
                        options={(["female", "male", "unknown"] as const).map((value) => ({ value, label: form.sexOptions[value] }))}
                      />
                    ),
                  },
                  {
                    key: "marks",
                    icon: "sparkles",
                    label: form.marks,
                    short: t.marks,
                    text: live.marks,
                    optional: true,
                    invalid: Boolean(errors.kind?.marks),
                    panel: (
                      <CountedField
                        id={id("marks")}
                        name="marks"
                        label={form.marks}
                        placeholder={form.marksExample}
                        max={MARKS_MAX}
                        defaultValue={kind.marks}
                        error={errors.kind?.marks}
                      />
                    ),
                  },
                  {
                    key: "microchip",
                    icon: "shieldCheck",
                    label: form.microchip,
                    text: live.microchip,
                    optional: true,
                    invalid: Boolean(errors.kind?.microchip ?? state.repeatedMicrochip),
                    panel: (
                      <>
                        <FormField
                          id={id("microchip")}
                          label={<span className="visuallyHidden">{form.microchip}</span>}
                          hint={form.microchipHint}
                          error={errors.kind?.microchip}
                        >
                          {(control) => (
                            <Input
                              {...control}
                              name="microchip"
                              autoComplete="off"
                              autoCapitalize="characters"
                              spellCheck={false}
                              maxLength={24}
                              placeholder={form.microchipExample}
                              defaultValue={kind.microchip}
                              onBlur={(event) => {
                                event.target.value = formatMicrochip(normalizeMicrochip(event.target.value));
                              }}
                            />
                          )}
                        </FormField>
                        {state.repeatedMicrochip ? (
                          <p className={phrase.note} role="alert">
                            {form.microchipRepeated(state.repeatedMicrochip)}
                          </p>
                        ) : null}
                        {kind.microchipSeen ? <input type="hidden" name="microchip_seen" value={kind.microchipSeen} /> : null}
                      </>
                    ),
                  },
                  pet
                    ? {
                        key: "health",
                        icon: "stethoscope",
                        label: t.health,
                        text: noted.length > 0 ? t.noted(noted.length) : "",
                        optional: true,
                        panel: (
                          <>
                            <p className={phrase.note}>{noted.length > 0 ? noted.join(", ") : t.healthText}</p>
                            <Button variant="neutral" aria-haspopup="dialog" onClick={() => setHealth(true)}>
                              {t.openHealth}
                            </Button>
                          </>
                        ),
                      }
                    : null,
                ]}
              />
            </div>
          </div>
        </form>
        <SheetFoot>
          <ButtonLink variant="ghost" href={back.href} data-leaves="">
            {getMessages().ui.cancel}
          </ButtonLink>
          <Button type="submit" form={id("form")} loading={pending} loadingLabel={form.submitting}>
            {pet ? t.saveEdit : t.save}
          </Button>
        </SheetFoot>
      </WindowPage>
      {picker.element}
      {/* Fuera del formulario: lo que se anota ahí se guarda aparte. */}
      {pet ? (
        <VetNames vets={pet.health.vets}>
          <ConditionsWindow {...pet.health} open={health} onClose={() => setHealth(false)} />
        </VetNames>
      ) : null}
    </>
  );
}

/** Qué animal era y su raza. */
function AnimalFields({
  uid,
  catalog,
  values,
  errors,
  onWriting,
}: {
  uid: string;
  catalog: SpeciesCatalog;
  values: AnimalFormValues;
  errors: NonNullable<MemoryFormState["errors"]["kind"]>;
  /** Empieza o termina de escribir la raza. */
  onWriting: (writing: boolean) => void;
}) {
  const t = getMessages().animalForm;
  const [species, setSpecies] = useState(values.taxonChoice ?? "");
  const [listedTaxon, setListedTaxon] = useState(values.taxonListed ?? "");
  const listed = species === OTHER_SPECIES;
  const slug = catalog.quickPicks.find((taxon) => taxon.id === species)?.slug ?? "";
  const breed = species ? breedKind(slug) : "none";
  const suggestions = t.breedSuggestions[slug] ?? [];
  // Con otra especie, su raza y su duda de antes ya no aplican.
  const same = species === values.taxonChoice;
  return (
    <>
      <RadioGroup
        id={`${uid}taxon`}
        name="taxon"
        legend={<span className="visuallyHidden">{getMessages().farewell.remember.species}</span>}
        appearance="boxes"
        defaultValue={values.taxonChoice}
        error={listed ? undefined : errors.taxon}
        onValueChange={setSpecies}
        required
        options={[
          ...catalog.quickPicks.map((taxon) => ({ value: taxon.id, label: t.quickLabels[taxon.slug] ?? taxon.name, icon: quickPickIcon(taxon.slug) ?? ("search" as const) })),
          { value: OTHER_SPECIES, label: t.otherSpecies, icon: "squirrel" as const },
        ]}
      />
      {listed ? (
        <FormField id={`${uid}taxon_listed`} label={t.speciesList} error={errors.taxon} required>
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
      {breed === "none" ? null : (
        <div key={species} className="enter" onFocus={() => onWriting(true)} onBlur={() => onWriting(false)}>
          <FormField id={`${uid}breed`} label={<OptionalLabel>{t.breedLabels[breed]}</OptionalLabel>} error={errors.breed}>
            {(control) => <Combobox {...control} name="breed" maxLength={BREED_MAX} suggestions={suggestions} defaultValue={same ? values.breed : undefined} />}
          </FormField>
        </div>
      )}
      {values.uncertain && same && (!listed || listedTaxon === values.taxonListed) ? <input type="hidden" name="taxon_uncertain" value="on" /> : null}
    </>
  );
}
