"use client";

import { startTransition, useEffect, useId, useState, useTransition, ViewTransition } from "react";
import { isLook } from "@/domain/animals/character";
import { isPetColor } from "@/domain/animals/color";
import { getMessages } from "@/i18n";
import { saveLooks } from "./actions";
import styles from "./AskLooks.module.css";
import { ColorSwatches, LookTiles } from "./LooksFields";

/** Una mascota ya registrada a la que le falta un dato para tener personaje. */
export type AskedPet = { id: string; name: string; species: string; color: string | null; missing: "color" | "look" };

/** Lo que se lee «Listo» antes de seguir con la siguiente. */
const DONE_FOR = 2600;

type Asked = AskedPet & { value: string | null; result: "done" | "onItsWay" | "failed" | null };

/**
 * «¿De qué color es Thor?» en Mis mascotas (maqueta aprobada el 28 dic 2026):
 * un toque y su personaje sale en el encabezado. Va una mascota a la vez y
 * desaparece cuando ya no falta ninguna. `ready`: las que ya tienen personaje.
 */
export function AskLooks({ pets, ready }: { pets: readonly AskedPet[]; ready: readonly string[] }) {
  const t = getMessages().looks.ask;
  const id = useId();
  const [asked, setAsked] = useState<Asked | null>(null);
  const [saving, startSaving] = useTransition();
  const next = pets[0];
  // Lo contestado se queda a la vista un momento, aunque la lista ya no lo traiga.
  const shown: Asked | null = asked ?? (next ? { ...next, value: null, result: null } : null);

  const answered = asked?.result === "done" ? asked : null;
  useEffect(() => {
    if (!answered) return;
    const timer = setTimeout(() => startTransition(() => setAsked(null)), DONE_FOR);
    return () => clearTimeout(timer);
  }, [answered]);

  const save = (value: string | null) => {
    if (!shown || !value || saving) return;
    const pet = { id: shown.id, name: shown.name, species: shown.species, color: shown.color, missing: shown.missing };
    setAsked({ ...pet, value, result: null });
    startSaving(async () => {
      const saved = await saveLooks(pet.id, pet.missing === "color" ? { color: value } : { look: value });
      startTransition(() => setAsked({ ...pet, value, result: saved ? "done" : "failed" }));
    });
  };

  if (!shown) return null;
  const { missing, name, species, color, value, result } = shown;
  const text =
    result === "failed" ? t.failed : result === "done" ? (ready.includes(shown.id) ? t.done : t.onItsWay) : t.text;
  const locked = saving || result === "done";
  return (
    <ViewTransition key={`${shown.id}-${missing}`} enter="rowIn" exit="rowOut" default="none">
      <fieldset className={styles.card} aria-describedby={`${id}-text`}>
        <legend className={styles.title}>{missing === "color" ? t.color(name) : t.look(name)}</legend>
        <p id={`${id}-text`} role="status" className={styles.text} data-failed={result === "failed" || undefined}>
          {text}
        </p>
        {missing === "color" ? (
          <ColorSwatches id={id} name={id} species={species} value={isPetColor(value) ? value : null} onChange={save} disabled={locked} />
        ) : (
          <LookTiles id={id} name={id} species={species} color={isPetColor(color) ? color : null} value={isLook(species, value) ? value : null} onChange={save} disabled={locked} />
        )}
      </fieldset>
    </ViewTransition>
  );
}
