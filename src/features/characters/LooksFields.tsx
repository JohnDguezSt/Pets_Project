"use client";

import { useState } from "react";
import { Icon } from "@/design-system/icons";
import { type DogLook, isDogLook, lookOfBreed } from "@/domain/animals/character";
import { colorsFor, isPetColor, type PetColor } from "@/domain/animals/color";
import { fullField } from "@/features/forms/FormShell";
import { Wave, type WaveShape } from "@/features/shell/Wave";
import { getMessages } from "@/i18n";
import { offeredLooks, readyCharacter } from "./character";
import { CharacterImage } from "./CharacterGroup";
import styles from "./LooksFields.module.css";

/** Las muestras de color: radios nativos. Tocar la elegida la quita, porque es opcional. */
export function ColorSwatches({
  id,
  name,
  species,
  value,
  onChange,
  disabled,
}: {
  id: string;
  name: string;
  species: string;
  value: PetColor | null;
  onChange: (color: PetColor | null) => void;
  disabled?: boolean;
}) {
  const { colors } = getMessages().looks;
  return (
    <div className={styles.swatches}>
      {colorsFor(species).map((color) => (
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

/** «¿A cuál se parece?»: los tipos de perro, con su personaje. */
export function LookTiles({
  id,
  name,
  value,
  onChange,
  disabled,
}: {
  id: string;
  name: string;
  value: DogLook | null;
  onChange: (look: DogLook) => void;
  disabled?: boolean;
}) {
  const t = getMessages().looks;
  return (
    <div className={styles.looks}>
      {offeredLooks.map((look) => {
        const sample = (["miel", "gris"] as const).map((color) => readyCharacter({ dog: true, breed: null, looksLike: look, color })).find(Boolean);
        return (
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
              <span className={styles.lookArt} aria-hidden="true">
                {sample ? <CharacterImage character={sample} /> : <Icon name="pawPrint" />}
              </span>
              {t.dogs[look]}
            </label>
          </div>
        );
      })}
    </div>
  );
}

const hill = (["phone", "tablet", "desktop"] as const).map((size) => ({
  size,
  width: 212,
  height: 106,
  back: "",
  front: "M0 106A106 106 0 0 1 212 106Z",
})) satisfies readonly WaveShape[];

/** Cómo saldrá en la app, o qué falta para saberlo. */
function Preview({ name, character, needs }: { name: string; character: string | null; needs: "color" | "look" | null }) {
  const t = getMessages().looks.preview;
  const [title, text] = character
    ? [t.ready(name), t.readyText]
    : needs
      ? [needs === "color" ? t.needsColor : t.needsLook, t.needsText]
      : [t.onItsWay, t.onItsWayText];
  return (
    <div className={styles.preview}>
      <div className={styles.scene} data-sky="afternoon" aria-hidden="true">
        <span className={styles.hill}>
          <Wave shapes={hill} />
        </span>
        {character ? (
          <CharacterImage key={character} character={character} className={styles.character} />
        ) : (
          <Icon name="pawPrintFill" className={styles.paw} />
        )}
      </div>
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
}: {
  /** Prefijo de los ids, único por formulario. */
  uid: string;
  /** Identificador de la especie («perro»), o vacío si es de la lista larga. */
  species: string;
  breed: string;
  /** Ya terminó de escribir la raza. */
  settled: boolean;
  name: string;
  color?: string;
  looksLike?: string;
}) {
  const t = getMessages().looks;
  const id = `${uid}looks`;
  const [color, setColor] = useState<PetColor | null>(isPetColor(initialColor) ? initialColor : null);
  const [look, setLook] = useState<DogLook | null>(isDogLook(looksLike) ? looksLike : null);
  const [asking, setAsking] = useState(look !== null);
  const dog = species === "perro";
  const known = lookOfBreed(breed);
  // Solo cambia cuando la raza ya está escrita, para que no aparezca y desaparezca a cada letra.
  const asks = dog && !known && (breed.trim() !== "" || color !== null || look !== null);
  if (settled && asks !== asking) setAsking(asks);
  const shown = asking && !known;

  return (
    <>
      {shown ? (
        <fieldset className={`${styles.field} ${fullField} enter`}>
          <legend className={styles.legend}>{t.looksLike}</legend>
          <LookTiles id={id} name="looks_like" value={look} onChange={setLook} />
        </fieldset>
      ) : null}
      <fieldset className={styles.field}>
        <legend className={styles.legend}>
          {t.color} <span className={styles.chosen}>{color ? t.colors[color] : getMessages().ui.optional}</span>
        </legend>
        <ColorSwatches id={id} name="color" species={species} value={color} onChange={setColor} />
      </fieldset>
      {dog ? (
        <Preview
          name={name}
          character={readyCharacter({ dog, breed, looksLike: shown ? look : null, color })}
          needs={!color ? "color" : !known && !look ? "look" : null}
        />
      ) : null}
    </>
  );
}
