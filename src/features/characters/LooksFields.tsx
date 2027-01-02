"use client";

import { useState } from "react";
import { isLook, type Look, lookOfBreed } from "@/domain/animals/character";
import { colorsFor, isPetColor, type PetColor } from "@/domain/animals/color";
import { familyOf } from "@/domain/animals/family";
import { fullField } from "@/features/forms/FormShell";
import { getMessages } from "@/i18n";
import { lookName, offeredLooks, readyCharacter } from "./character";
import { CharacterImage } from "./CharacterGroup";
import { BELOW_CUT } from "./images";
import styles from "./LooksFields.module.css";

/** Las muestras de color: radios nativos. Tocar la elegida la quita, porque es opcional. */
export function ColorSwatches({
  id,
  name,
  species,
  value,
  kept,
  onChange,
  disabled,
}: {
  id: string;
  name: string;
  species: string;
  value: PetColor | null;
  /** El que ya tenía guardado: se ofrece aunque no sea de los de su especie, para no perderlo. */
  kept?: PetColor | null;
  onChange: (color: PetColor | null) => void;
  disabled?: boolean;
}) {
  const { colors } = getMessages().looks;
  const usual = colorsFor(species);
  const offered = kept && !usual.includes(kept) ? [...usual, kept] : usual;
  return (
    <div className={styles.swatches}>
      {offered.map((color) => (
        <input
          key={color}
          id={`${id}-${color}`}
          type="radio"
          name={name}
          value={color}
          checked={value === color}
          disabled={disabled}
          aria-label={colors[color]}
          title={colors[color]}
          className={styles.swatch}
          style={{ background: `var(--coat-${color}) border-box` }}
          onChange={() => onChange(color)}
          onClick={() => {
            if (value === color) onChange(null);
          }}
        />
      ))}
    </div>
  );
}

/** «¿A cuál se parece?»: los tipos de su especie, con su personaje del color elegido. */
export function LookTiles({
  id,
  name,
  species,
  color,
  value,
  onChange,
  disabled,
}: {
  id: string;
  name: string;
  species: string;
  color: PetColor | null;
  value: Look | null;
  onChange: (look: Look) => void;
  disabled?: boolean;
}) {
  return (
    <div className={styles.looks}>
      {offeredLooks(species, color).map(({ look, sample }) => (
          <div key={look} className={styles.look}>
            <input
              id={`${id}-${look}`}
              type="radio"
              name={name}
              value={look}
              checked={value === look}
              disabled={disabled}
              onChange={() => onChange(look)}
              className={styles.lookRadio}
            />
            <label htmlFor={`${id}-${look}`} className={styles.lookLabel}>
              <span key={sample} className={`${styles.lookArt} enterCalm`} aria-hidden="true">
                <CharacterImage character={sample} />
              </span>
              {lookName(species, look)}
            </label>
          </div>
      ))}
    </div>
  );
}

/**
 * Cómo saldrá en la app, o qué falta para saberlo. `peek`: en celular y tablet
 * se asoma aquí, porque la vista previa queda hasta arriba.
 */
function Preview({ name, character, needs, peek, memory }: { name: string; character: string | null; needs: "color" | "look" | null; peek: boolean; memory: boolean }) {
  const t = getMessages().looks.preview;
  const [title, text] = character
    ? memory
      ? [t.memory(name), t.memoryText]
      : [t.ready(name), t.readyText]
    : needs
      ? [needs === "color" ? t.needsColor : t.needsLook, t.needsText]
      : [t.onItsWay, memory ? t.memoryOnItsWay : t.onItsWayText];
  return (
    <div>
      {peek && character ? (
        <div key={character} className={`${styles.peek} enterCalm`} data-always={memory || undefined} style={{ marginBlockEnd: `calc(${-BELOW_CUT} * var(--peek))` }}>
          <CharacterImage character={character} />
        </div>
      ) : null}
      <div className={styles.says} role="status">
        <p className={styles.title}>{title}</p>
        <p>{text}</p>
      </div>
    </div>
  );
}

/**
 * Color y personaje, al registrar y al editar (maqueta aprobada el 28 dic
 * 2026): el personaje sale solo de la raza y el color. Si la raza no dice a
 * cuál se parece, se pregunta. Las especies sin personajes solo guardan su color.
 */
export function LooksFields({
  uid,
  species,
  breed,
  settled,
  name,
  color: initialColor,
  looksLike,
  memory = false,
}: {
  /** Prefijo de los ids, único por formulario. */
  uid: string;
  /** Identificador de la especie («perro»), o vacío si aún no se elige. */
  species: string;
  breed: string;
  /** Ya terminó de escribir la raza. */
  settled: boolean;
  name: string;
  color?: string;
  looksLike?: string;
  /** De quien ya falleció: acompaña su altar. */
  memory?: boolean;
}) {
  const t = getMessages().looks;
  const id = `${uid}looks`;
  const [color, setColor] = useState<PetColor | null>(isPetColor(initialColor) ? initialColor : null);
  const [look, setLook] = useState<Look | null>(isLook(species, looksLike) ? looksLike : null);
  const [asking, setAsking] = useState(look !== null);
  const hasCharacters = familyOf(species) !== null;
  const known = lookOfBreed(species, breed);
  // Solo cambia cuando la raza ya está escrita, para que no aparezca y desaparezca a cada letra.
  const asks = hasCharacters && !known && (breed.trim() !== "" || color !== null || look !== null);
  if (settled && asks !== asking) setAsking(asks);
  const shown = asking && !known;

  return (
    <>
      {shown ? (
        <fieldset className={`${styles.field} ${fullField} enter`}>
          <legend className={styles.legend}>{t.looksLike}</legend>
          <LookTiles id={id} name="looks_like" species={species} color={color} value={look} onChange={setLook} />
        </fieldset>
      ) : null}
      <fieldset className={styles.field}>
        <legend className={styles.legend}>
          {t.color} <span className={styles.chosen}>{color ? t.colors[color] : getMessages().ui.optional}</span>
        </legend>
        <ColorSwatches id={id} name="color" species={species} value={color} kept={isPetColor(initialColor) ? initialColor : null} onChange={setColor} />
      </fieldset>
      {hasCharacters ? (
        <Preview
          name={name}
          character={readyCharacter({ species, breed, looksLike: shown ? look : null, color })}
          peek={memory || !shown}
          memory={memory}
          needs={!color ? "color" : !known && !look ? "look" : null}
        />
      ) : null}
    </>
  );
}
