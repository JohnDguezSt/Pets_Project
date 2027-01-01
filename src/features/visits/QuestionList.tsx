"use client";

import { type KeyboardEvent, type ReactNode, startTransition, useId, useRef, ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { FormField } from "@/design-system/patterns";
import { Button, Input } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import { MAX_LINE, MAX_QUESTIONS } from "./visit-view";
import styles from "./Visits.module.css";

/** Preguntas para el veterinario: agregar una por una y quitarlas. Es la misma lista al agendar y en la cita. */
export function QuestionList({
  questions,
  onChange,
  label,
  name,
  error,
}: {
  questions: readonly string[];
  /** Recibe cómo cambia la lista: dos toques seguidos no se pisan. */
  onChange: (update: (list: readonly string[]) => string[]) => void;
  /** Etiqueta visible del campo; sin ella, el título del bloque ya lo dice. */
  label?: ReactNode;
  /** Dentro de un formulario: viajan con él, también la que se escribió sin tocar «Agregar». */
  name?: string;
  error?: string;
}) {
  const t = getMessages().visits.questions;
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const full = questions.length >= MAX_QUESTIONS;

  const change = (update: (list: readonly string[]) => string[]) => {
    startTransition(() => onChange(update));
    input.current?.focus();
  };
  // El campo guarda lo escrito, no React: mientras la lista se anima, lo que se teclea no se pierde.
  const add = () => {
    const field = input.current;
    if (!field) return;
    const question = field.value.replace(/\s+/g, " ").trim();
    field.value = "";
    if (!question) return field.focus();
    change((list) => [...list, question]);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    add();
  };

  return (
    <FormField
      id={id}
      label={label ?? <span className="visuallyHidden">{t.label}</span>}
      hint={full ? t.full(MAX_QUESTIONS) : undefined}
      error={error}
    >
      {(control) => (
        // Sin formulario, cada pregunta se guarda al agregarla; la que se está escribiendo, no.
        <div data-draft={name ? undefined : ""} className={styles.questions}>
          {questions.length > 0 ? (
            <ol role="list" className={styles.questionList}>
              {questions.map((question, index) => (
                // Dos iguales son posibles: el lugar las distingue.
                <ViewTransition key={`${question}${questions.slice(0, index).filter((item) => item === question).length}`} enter="rowIn" exit="rowOut" default="none">
                  <li className={styles.question}>
                    <span className={styles.number} aria-hidden="true">
                      {index + 1}
                    </span>
                    <span className={styles.questionText}>{question}</span>
                    {name ? <input type="hidden" name={name} value={question} /> : null}
                    <button
                      type="button"
                      className={styles.remove}
                      aria-label={t.remove(question)}
                      onClick={() => change((list) => list.filter((_, place) => place !== list.indexOf(question)))}
                    >
                      <Icon name="x" size="sm" />
                    </button>
                  </li>
                </ViewTransition>
              ))}
            </ol>
          ) : null}
          <div className={styles.addQuestion}>
            <Input
              {...control}
              ref={input}
              name={name}
              autoComplete="off"
              maxLength={MAX_LINE}
              disabled={full}
              placeholder={questions.length > 0 ? t.another : t.first}
              onKeyDown={onKeyDown}
            />
            <Button variant="neutral" disabled={full} onClick={add}>
              <Icon name="plus" />
              {t.add}
            </Button>
          </div>
        </div>
      )}
    </FormField>
  );
}
