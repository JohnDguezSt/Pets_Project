"use client";

import { useId, useState } from "react";
import { Icon } from "@/design-system/icons";
import { FormField } from "@/design-system/patterns";
import { CheckGroup, DatePicker, Input, RadioGroup } from "@/design-system/primitives";
import {
  newerDose,
  type ParasiteForm,
  parasiteForms,
  type ParasiteLasts,
  parasiteLasts,
  type ParasiteTarget,
  parasiteTargets,
  parasiteWarnings,
  suggestParasite,
  targetsOf,
  usesLasts,
} from "@/domain/parasites/parasites";
import { ageInDays } from "@/domain/vaccines/suggest";
import { OptionalLabel } from "@/features/animals/KindFields";
import { Boxes } from "@/features/forms/Boxes";
import { DayPanel, dayWords } from "@/features/forms/BoxPanels";
import { Extras } from "@/features/forms/Extras";
import { getMessages } from "@/i18n";
import { formatRecordDate, targetsText } from "./format";
import type { FieldsProps } from "./HealthForm";
import { noteExtra } from "./HealthForm";
import styles from "./ParasiteFields.module.css";
import type { VaccineAid } from "./vaccine-aid";

const icons = { worms: "pill", fleas_ticks: "shieldCheck", heartworm: "heart" } as const;
const formIcons = { tablet: "pill", pipette: "drop", collar: "pawPrint", syrup: "firstAid", injection: "syringe" } as const;
const lastsKeys = Object.keys(parasiteLasts) as ParasiteLasts[];
type Own = NonNullable<FieldsProps["values"]["due"]>;

/**
 * Desparasitar: qué se le dio, contra qué, cuándo y cuánto protege. Cada cosa
 * lleva su propia próxima fecha: la sugerida ya viene puesta y se puede cambiar
 * o quitar. La app no calcula la dosis.
 */
export function ParasiteFields({ today, aid, recordId, values, errors }: FieldsProps & { aid?: VaccineAid; recordId?: string }) {
  const t = getMessages().health;
  const p = t.parasites;
  const uid = useId();
  const species = aid?.pet.species ?? "";
  const possible = targetsOf(species);
  const [form, setForm] = useState<ParasiteForm>(values.form ?? "tablet");
  const [targets, setTargets] = useState<ParasiteTarget[]>(() => (values.targets?.length ? [...values.targets] : possible.length === 1 ? [...possible] : []));
  const [day, setDay] = useState(values.dateDay ?? today);
  /** `null`: no sabe; sin definir, todavía no lo dice. */
  const [lasts, setLasts] = useState<ParasiteLasts | null | undefined>(values.lasts ?? (recordId ? null : undefined));
  /** El grupo de opciones guarda su propio valor: cambia al elegir un collar. */
  const [picker, setPicker] = useState(0);
  /** Fechas que ya no se calculan: las que puso la persona y, al corregir, las que ya tenía. */
  const [own, setOwn] = useState<Own>(values.due ?? {});
  const [editing, setEditing] = useState<ParasiteTarget | null>(null);

  const chosen = parasiteTargets.filter((target) => targets.includes(target));
  const asksLasts = usesLasts(species) && chosen.includes("fleas_ticks");
  const facts = { species, ageDays: aid ? ageInDays(aid.pet, day || today) : null, indoors: aid?.parasites.indoors ?? false };
  const warnings = parasiteWarnings(facts, chosen);
  /** Cambió de qué depende la fecha: se vuelve a sugerir, salvo la que puso la persona. */
  const refresh = () => setOwn((dates) => Object.fromEntries(Object.entries(dates).filter(([, item]) => item.date && !item.suggested)));
  const change = (next: ParasiteLasts | null) => {
    setLasts(next);
    refresh();
  };

  const dueOf = (target: ParasiteTarget) => {
    const suggestion = suggestParasite(facts, target, day || today, lasts ?? null);
    const newer = newerDose(aid?.parasites.doses ?? [], target, day || today, recordId);
    const mine = own[target];
    if (mine) return { date: mine.date, suggested: mine.suggested, suggestion, newer: null };
    return { date: newer ? "" : (suggestion.date ?? ""), suggested: !newer && suggestion.date !== null, suggestion, newer };
  };

  return (
    <>
      <input type="hidden" name="date_precision" value="day" />
      <Boxes
        problem={errors}
        boxes={[
          {
            key: "targets",
            icon: "shieldCheck",
            label: p.targets,
            text: chosen.join(),
            open: true,
            help: p.targetsHelp,
            invalid: errors.targets !== undefined,
            panel: (
              <div className={styles.targets}>
                <CheckGroup
                  id={`${uid}targets`}
                  name="targets"
                  appearance="boxes"
                  legend={<span className="visuallyHidden">{p.targets}</span>}
                  options={possible.map((value) => ({ value, label: targetsText([{ target: value }]) }))}
                  value={chosen}
                  onValueChange={setTargets}
                />
                {errors.targets && chosen.length === 0 ? (
                  <p className={styles.error} role="alert">
                    {errors.targets}
                  </p>
                ) : null}
              </div>
            ),
          },
          asksLasts
            ? {
                key: "lasts",
                icon: "clock",
                label: p.lasts,
                text: lasts === undefined ? "" : p.lastsNames[lasts ?? "unknown"],
                open: true,
                help: p.lastsHelp,
                panel: (
                  <RadioGroup
                    key={picker}
                    id={`${uid}lasts`}
                    name="lasts"
                    legend={<span className="visuallyHidden">{p.lasts}</span>}
                    appearance="boxes"
                    defaultValue={lasts === undefined ? undefined : (lasts ?? "unknown")}
                    onValueChange={(value) => change(lastsKeys.find((key) => key === value) ?? null)}
                    options={[...lastsKeys, "unknown" as const].map((value) => ({ value, label: p.lastsNames[value] }))}
                  />
                ),
              }
            : null,
          {
            key: "form",
            icon: "pill",
            label: p.form,
            text: p.formNames[form],
            quick: true,
            panel: (
              <RadioGroup
                id={`${uid}form`}
                name="form"
                legend={<span className="visuallyHidden">{p.form}</span>}
                appearance="boxes"
                defaultValue={form}
                onValueChange={(value) => {
                  const next = parasiteForms.find((item) => item === value) ?? "tablet";
                  setForm(next);
                  // Un collar suele durar mucho más que lo demás; lo que ya dijo la persona se respeta.
                  if (next === "collar" && lasts === undefined) {
                    change("m8");
                    setPicker((count) => count + 1);
                  }
                }}
                options={parasiteForms.map((value) => ({ value, label: p.formNames[value], icon: formIcons[value] }))}
              />
            ),
          },
          {
            key: "day",
            icon: "calendar",
            label: p.given,
            short: t.boxes.when,
            text: dayWords(day, today),
            invalid: errors.date !== undefined,
            panel: (finish) => (
              <DayPanel
                id={`${uid}date_day`}
                name="date_day"
                label={p.given}
                today={today}
                value={day}
                error={errors.date}
                onChange={(next) => {
                  setDay(next);
                  refresh();
                }}
                finish={finish}
              />
            ),
          },
        ]}
      />

      {warnings.length > 0 ? (
        <ul className={styles.warnings}>
          {warnings.map(({ key, source }) => (
            <li key={key} className="enter">
              <Icon name="warning" />
              <p>
                {p.warnings[key]} {source ? <Source {...source} /> : null}
              </p>
            </li>
          ))}
        </ul>
      ) : null}

      {chosen.length > 0 ? (
        <div className={styles.dates} aria-live="polite">
          {chosen.map((target) => {
            const { date, suggested, suggestion, newer } = dueOf(target);
            const name = targetsText([{ target }]);
            const open = editing === target;
            // Todavía no dice cuánto protege: la pregunta ya está arriba.
            const waiting = target === "fleas_ticks" && asksLasts && lasts === undefined && !date;
            return (
              <div key={target} className={`${styles.card} enter`}>
                <input type="hidden" name={`next_${target}`} value={date} />
                {suggested ? <input type="hidden" name={`suggested_${target}`} value="on" /> : null}
                <Icon name={icons[target]} />
                <div className={styles.text}>
                  <span className={styles.kicker}>{date && date <= today ? p.was(name) : p.next(name)}</span>
                  <b className={date ? styles.date : styles.none}>{date ? formatRecordDate(date, "day", "short") : waiting ? p.waiting : p.noDate}</b>
                  <span>
                    {newer ? (
                      p.superseded(formatRecordDate(newer, "day", "short"))
                    ) : waiting ? (
                      p.waitingText
                    ) : date && !suggested ? (
                      p.own
                    ) : (
                      <>
                        {p.reasons[suggestion.reason]} {suggestion.source ? <Source {...suggestion.source} /> : null}
                      </>
                    )}
                  </span>
                </div>
                <button type="button" className={styles.edit} aria-label={p.change(name)} aria-expanded={open} onClick={() => setEditing(open ? null : target)}>
                  <Icon name={open ? "check" : date ? "pencil" : "calendarPlus"} />
                </button>
                {open ? (
                  <div className={`${styles.field} enter`}>
                    <FormField id={`${uid}next_${target}`} label={<OptionalLabel>{t.nextDue}</OptionalLabel>} hint={t.nextDueHint}>
                      {(control) => (
                        <DatePicker
                          {...control}
                          name={`picker_${target}`}
                          min={day || "1900-01-01"}
                          max={`${Number(today.slice(0, 4)) + 10}-12-31`}
                          today={today}
                          clearable
                          defaultValue={date}
                          onValueChange={(value) => setOwn((dates) => ({ ...dates, [target]: { date: value, suggested: false } }))}
                        />
                      )}
                    </FormField>
                  </div>
                ) : null}
              </div>
            );
          })}
          {errors.nextDue ? (
            <p className={styles.error} role="alert">
              {errors.nextDue}
            </p>
          ) : null}
          <p className={styles.note}>{p.note}</p>
        </div>
      ) : null}

      <Extras
        items={[
          {
            key: "product",
            label: p.addProduct,
            shown: Boolean(values.product) || errors.product !== undefined,
            content: (
              <FormField id={`${uid}product`} label={<OptionalLabel>{p.product}</OptionalLabel>} hint={p.productHint} error={errors.product}>
                {(control) => <Input {...control} name="product" maxLength={80} autoComplete="off" defaultValue={values.product} />}
              </FormField>
            ),
          },
          noteExtra({ kind: "parasite", id: `${uid}note`, value: values.note, error: errors.note }),
        ]}
      />
    </>
  );
}

function Source({ name, url }: { name: string; url: string }) {
  return (
    <a className={styles.source} href={url} target="_blank" rel="noopener noreferrer">
      {name}
      <span className="visuallyHidden"> {getMessages().health.parasites.newTab}</span>
    </a>
  );
}
