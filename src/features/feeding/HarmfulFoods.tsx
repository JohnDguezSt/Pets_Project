"use client";

import { useState } from "react";
import { Icon } from "@/design-system/icons";
import { type Harmful, harmfulFor } from "@/domain/feeding/harmful";
import type { DiaryPet } from "@/features/diary/DiaryScene";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import { FoodArt } from "./FoodArt";
import { Sources } from "./Sources";
import styles from "./Harmful.module.css";

const t = getMessages().feeding.harmful;

/** «Qué le hace daño» (pedido del responsable, 29 dic 2026): un renglón que abre la lista dibujada. */
export function HarmfulFoods({ pet }: { pet: DiaryPet }) {
  const [open, setOpen] = useState(false);
  const list = harmfulFor(pet.careGroup);
  if (!list) return null;
  const group = (title: string, items: readonly Harmful[]) =>
    items.length > 0 ? (
      <section aria-label={title} className={styles.group}>
        <h3 className={styles.title}>{title}</h3>
        <ul role="list" className={styles.foods}>
          {items.map((item) => (
            <li key={item}>
              <FoodArt item={item} className={styles.art} />
              <b>{t.items[item].name}</b>
              <span>{t.items[item].why}</span>
            </li>
          ))}
        </ul>
      </section>
    ) : null;
  return (
    <>
      <button type="button" className={styles.open} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className={styles.peek}>
          {list.never.slice(0, 3).map((item) => (
            <FoodArt key={item} item={item} />
          ))}
        </span>
        {t.open}
        <Icon name="chevronRight" />
      </button>
      <PetSheet open={open} pet={pet} art="food" title={t.title(pet.name)} onClose={() => setOpen(false)}>
        <div className={styles.lists}>
          {group(t.never, list.never)}
          {group(t.avoid, list.avoid)}
          {group(t.care, list.care)}
          <p className={styles.help}>
            <Icon name="stethoscope" />
            <span>
              <b>{t.ate}</b> {t.call}
            </span>
          </p>
          <p className={styles.soft}>{t.partial}</p>
          <Sources list={list.sources} />
        </div>
      </PetSheet>
    </>
  );
}
