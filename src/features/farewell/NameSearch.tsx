"use client";

import { Input } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import styles from "./Shelf.module.css";

/** «Buscar por nombre», cuando ya son muchos. */
export function NameSearch({ value, found, onChange }: { value: string; found: number; onChange: (value: string) => void }) {
  const t = getMessages().farewell.past;
  return (
    <div className={styles.search} role="search">
      <Input
        type="search"
        icon="search"
        aria-label={t.search}
        placeholder={t.search}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <span role="status" className="visuallyHidden">
        {value.trim() && found > 0 ? t.found(found) : ""}
      </span>
    </div>
  );
}
