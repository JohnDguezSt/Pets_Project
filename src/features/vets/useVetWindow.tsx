"use client";

import { type ReactNode, type SubmitEvent, useId, useRef, useState, useTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, Block, FormField, ToastArea, useToast } from "@/design-system/patterns";
import { Button, Checkbox, Input } from "@/design-system/primitives";
import { OptionalLabel } from "@/features/animals/KindFields";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { Sheet, SheetFoot } from "@/features/documents/Sheet";
import { Points } from "@/features/farewell/Points";
import { FormMessage } from "@/features/forms/FormMessage";
import { useFocusResult } from "@/features/forms/useFocusResult";
import { getMessages } from "@/i18n";
import type { Veterinarian } from "@/server/veterinarians";
import { deleteVeterinarian, saveVeterinarian, type VetField, type VetResult } from "./actions";
import type { VetPet } from "./vet-view";
import styles from "./VetWindow.module.css";

type Target = { vet: Veterinarian | null; habitual: readonly string[]; name?: string };

/** Las ventanas para agregar, editar y eliminar un veterinario, y cómo abrirlas. */
export function useVetWindow(pets: readonly VetPet[]): {
  /** Con quién empieza marcado como habitual y, si ya se escribió, su nombre. */
  add: (habitual?: readonly string[], name?: string) => void;
  edit: (vet: Veterinarian) => void;
  element: ReactNode;
} {
  const t = getMessages().vets;
  /** Al cerrar se conserva: la ventana se va con lo último que mostró. */
  const [target, setTarget] = useState<Target>({ vet: null, habitual: [] });
  const [open, setOpen] = useState<"form" | "removal" | null>(null);
  /** Cambia en cada apertura: el formulario empieza con lo guardado. */
  const [session, setSession] = useState(0);
  const [pending, run] = useTransition();
  const [problem, setProblem] = useState<Exclude<VetResult, { ok: true }> | null>(null);
  const { toast, notify } = useToast();
  const { vet } = target;

  const show = (next: Target) => {
    setTarget(next);
    setProblem(null);
    setSession((value) => value + 1);
    setOpen("form");
  };
  const send = (action: () => Promise<VetResult>, done: string) =>
    run(async () => {
      const result = await action().catch((): VetResult => ({ ok: false, message: t.errors.unexpected }));
      setProblem(result.ok ? null : result);
      if (!result.ok) return;
      setOpen(null);
      notify(done);
    });

  const element = (
    <>
      <Sheet
        open={open === "form"}
        wide
        kicker={t.form.kicker}
        title={vet ? t.form.editTitle : t.add}
        icon="stethoscope"
        locked={pending}
        onClose={() => setOpen((now) => (now === "form" ? null : now))}
      >
        <VetForm
          key={session}
          target={target}
          pets={pets}
          pending={pending}
          problem={open === "form" ? problem : null}
          onCancel={() => setOpen(null)}
          onRemove={() => {
            setProblem(null);
            setOpen("removal");
          }}
          onSave={(data) => send(() => saveVeterinarian(vet?.id ?? null, data), t.form.saved)}
        />
      </Sheet>
      <Sheet
        open={open === "removal"}
        title={t.removal.title(vet?.name ?? "")}
        icon="trash"
        locked={pending}
        onClose={() => setOpen((now) => (now === "removal" ? null : now))}
      >
        <Block tone="tint">
          <Points items={t.removal.points} icons={["trash", "bookOpen"]} />
          {open === "removal" && problem ? <Alert tone="danger" title={problem.message} announce="polite" /> : null}
        </Block>
        <SheetFoot>
          <Button variant="ghost" disabled={pending} onClick={() => setOpen(null)}>
            {t.removal.cancel}
          </Button>
          <Button
            variant="danger"
            loading={pending}
            loadingLabel={t.removal.removing}
            onClick={() => vet && send(() => deleteVeterinarian(vet.id), t.removal.done)}
          >
            {t.removal.confirm}
          </Button>
        </SheetFoot>
      </Sheet>
      <ToastArea toast={toast} />
    </>
  );

  return { add: (habitual = [], name) => show({ vet: null, habitual, name }), edit: (next) => show({ vet: next, habitual: next.animalIds }), element };
}

function VetForm({
  target: { vet, habitual, name: typed },
  pets,
  pending,
  problem,
  onCancel,
  onRemove,
  onSave,
}: {
  target: Target;
  pets: readonly VetPet[];
  pending: boolean;
  problem: Exclude<VetResult, { ok: true }> | null;
  onCancel: () => void;
  onRemove: () => void;
  onSave: (data: FormData) => void;
}) {
  const t = getMessages().vets;
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<{ status: "idle" | "error"; message?: string }>({ status: "idle" });
  const [known, setKnown] = useState(problem);
  if (known !== problem) {
    setKnown(problem);
    setState(problem ? { status: "error", message: problem.message } : { status: "idle" });
  }
  useFocusResult(formRef, state);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave(new FormData(event.currentTarget));
  };
  const field = (name: VetField, label: string, max: number, placeholder: string, more: { type?: "tel"; full?: boolean } = {}) => (
    <div className={more.full ? styles.full : undefined}>
      <FormField
        id={`${id}${name}`}
        label={name === "name" ? label : <OptionalLabel>{label}</OptionalLabel>}
        error={problem?.fieldErrors?.[name]}
        required={name === "name"}
      >
        {(control) => (
          <Input
            {...control}
            name={name}
            type={more.type ?? "text"}
            autoComplete="off"
            maxLength={max}
            placeholder={placeholder}
            defaultValue={vet?.[name] ?? (name === "name" ? typed : undefined) ?? ""}
          />
        )}
      </FormField>
    </div>
  );

  return (
    <form ref={formRef} id={id} noValidate className={styles.form} onSubmit={submit}>
      <FormMessage state={state} />
      <Block tone="tint">
        <div className={styles.fields}>
          {field("name", t.form.name, 120, t.form.nameHint)}
          {field("clinic", t.form.clinic, 120, t.form.clinicHint)}
          {field("phone", t.phone, 30, t.form.phoneHint, { type: "tel" })}
          {field("hours", t.hours, 120, t.form.hoursHint)}
          {field("address", t.address, 200, t.form.addressHint, { full: true })}
        </div>
      </Block>
      <Block tone="accent">
        {pets.length > 0 ? (
          <fieldset className={styles.pets} aria-describedby={`${id}pets`}>
            <legend>{t.form.habitual}</legend>
            <div className={styles.petList}>
              {pets.map((pet) => (
                <label key={pet.id} className={styles.pet}>
                  <input type="checkbox" name="animal" value={pet.id} defaultChecked={habitual.includes(pet.id)} className={styles.input} />
                  <PetPhoto id={pet.id} name={pet.name} url={pet.photoUrl} className={styles.face} />
                  <span className={styles.petName}>{pet.name}</span>
                  <Icon name="check" size="sm" className={styles.mark} />
                </label>
              ))}
            </div>
            <p id={`${id}pets`} className={styles.hint}>
              {t.form.habitualHint}
            </p>
          </fieldset>
        ) : null}
        <Checkbox id={`${id}emergencies`} name="emergencies" label={t.form.emergencies} defaultChecked={vet?.emergencies} />
      </Block>
      <SheetFoot apart={vet !== null}>
        {vet ? (
          <Button variant="ghost" className={styles.danger} disabled={pending} onClick={onRemove}>
            <Icon name="trash" />
            {t.form.remove}
          </Button>
        ) : (
          <Button variant="ghost" data-leaves="" disabled={pending} onClick={onCancel}>
            {getMessages().ui.cancel}
          </Button>
        )}
        <Button type="submit" form={id} loading={pending} loadingLabel={t.form.saving}>
          {t.form.save}
        </Button>
      </SheetFoot>
    </form>
  );
}
