"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/design-system/icons";
import { getMessages } from "@/i18n";
import styles from "./CopyButton.module.css";

/** Copia el número de microchip y lo confirma ahí mismo. */
export function CopyButton({ text }: { text: string }) {
  const t = getMessages().animalProfile;
  const [result, setResult] = useState<"copied" | "copyFailed" | null>(null);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), 2000);
    return () => clearTimeout(timer);
  }, [result]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("copyFailed");
    }
  };

  return (
    <span className={styles.copy}>
      <span role="status">
        {result ? (
          <span key={result} className="enter">
            {t[result]}
          </span>
        ) : null}
      </span>
      <button type="button" className={styles.button} onClick={copy} aria-label={t.copyMicrochip}>
        <Icon name={result === "copied" ? "check" : "copy"} />
      </button>
    </span>
  );
}
