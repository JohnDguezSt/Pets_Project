"use client";

import { Button, Input } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import styles from "./Shelf.module.css";

const t = getMessages().farewell.past;

export function NameSearch({ value, found, onChange }: { value: string; found: number; onChange: (value: string) => void }) {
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

export function NoneFound({ query, onClear }: { query: string; onClear: () => void }) {
  return (
    <div className={`${styles.none} enterCalm`} role="status">
      <h2 className={styles.emptyTitle}>{t.noneFound(query.trim())}</h2>
      <p>{t.noneFoundHint}</p>
      <Button variant="secondary" onClick={onClear}>
        {t.seeAll}
      </Button>
    </div>
  );
}
