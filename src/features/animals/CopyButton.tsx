"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Button } from "@/design-system/primitives";
import { getMessages } from "@/i18n";
import styles from "./CopyButton.module.css";

/** Copia el número de microchip y lo confirma en el mismo botón. */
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
    <>
      <Button variant="secondary" size="sm" onClick={copy} aria-label={result ? undefined : t.copyMicrochip}>
        <Icon name={result === "copied" ? "check" : "fileText"} className={styles.icon} />
        <span key={result} className="enter">
          {t[result ?? "copy"]}
        </span>
      </Button>
      <span role="status" className="visuallyHidden">
        {result ? t[result] : ""}
      </span>
    </>
  );
}
