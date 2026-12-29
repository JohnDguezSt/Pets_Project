import { useState } from "react";
import { FormField } from "@/design-system/patterns";
import { Button, Input } from "@/design-system/primitives";
import { fullField } from "@/features/forms/FormShell";
import { getMessages } from "@/i18n";
import type { EmergencyContact } from "@/server/contacts";
import styles from "./AnimalForm.module.css";
import { type AnimalField, CONTACT_MAX, type ContactPart, type ContactValues } from "./form-state";
import { OptionalLabel } from "./KindFields";

/** Los contactos que ya puso en otra de sus mascotas. */
export type ReusableContacts = { from: string; contacts: EmergencyContact[] } | null;

const filled = (contact?: ContactValues) => Object.values(contact ?? {}).some((value) => value?.trim());

/** A quién llamar si su tutor no puede: uno o dos, y los dos opcionales. */
export function EmergencyFields({
  uid,
  values = [],
  errors,
  reuse,
}: {
  uid: string;
  values?: ContactValues[];
  errors: Partial<Record<AnimalField, string>>;
  reuse?: ReusableContacts;
}) {
  const t = getMessages().animalForm.contacts;
  const [contacts, setContacts] = useState<ContactValues[]>(() => {
    const [first = {}, second] = values;
    return filled(second) ? [first, second!] : [first];
  });
  const change = (index: number, part: ContactPart, value: string) =>
    setContacts((now) => now.map((contact, at) => (at === index ? { ...contact, [part]: value } : contact)));
  // Quitar el primero sube al segundo.
  const remove = (index: number) => setContacts((now) => (now.length > 1 ? now.filter((_, at) => at !== index) : [{}]));

  return (
    <div className={`${styles.contacts} ${fullField}`}>
      <input type="hidden" name="contacts_asked" value="1" />
      <p className={styles.contactsText}>{t.text}</p>
      {reuse && !contacts.some(filled) ? (
        <Button
          size="sm"
          variant="neutral"
          className="enter"
          onClick={() => setContacts(reuse.contacts.map(({ name, relation, phone }) => ({ name, relation: relation ?? "", phone })))}
        >
          {t.reuse(reuse.from)}
        </Button>
      ) : null}
      {contacts.map((contact, index) => {
        const n = (index + 1) as 1 | 2;
        const field = (part: ContactPart) => ({
          name: `contact${n}_${part}`,
          value: contact[part] ?? "",
          maxLength: CONTACT_MAX[part],
          autoComplete: "off",
          onChange: (event: { target: { value: string } }) => change(index, part, event.target.value),
        });
        const id = (part: ContactPart) => `${uid}contact${n}_${part}`;
        return (
          <fieldset key={n} className={`${styles.contact} enter`}>
            <legend>{t.legend(n)}</legend>
            <FormField id={id("name")} label={t.nameOf(n)} error={errors[`contact${n}_name`]}>
              {(control) => <Input {...control} {...field("name")} />}
            </FormField>
            <FormField id={id("phone")} label={t.phoneOf(n)} error={errors[`contact${n}_phone`]}>
              {(control) => <Input {...control} {...field("phone")} type="tel" inputMode="tel" />}
            </FormField>
            <FormField id={id("relation")} label={<OptionalLabel>{t.relation}</OptionalLabel>} error={errors[`contact${n}_relation`]}>
              {(control) => <Input {...control} {...field("relation")} placeholder={t.relationExample} />}
            </FormField>
            {filled(contact) || contacts.length > 1 ? (
              <button type="button" className={styles.contactRemove} aria-label={t.remove(n)} onClick={() => remove(index)}>
                {t.removeShort}
              </button>
            ) : null}
          </fieldset>
        );
      })}
      {contacts.length === 1 && filled(contacts[0]) ? (
        <Button size="sm" variant="neutral" className="enter" onClick={() => setContacts((now) => [...now, {}])}>
          {t.another}
        </Button>
      ) : null}
    </div>
  );
}
