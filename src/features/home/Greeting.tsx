"use client";

import { type ReactNode, useEffect, useRef } from "react";
import styles from "./Home.module.css";

/** El saludo. Avisa cuánto crece con un nombre largo, para que el sol y la luna crucen más abajo. */
export function Greeting({ children }: { children: ReactNode }) {
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const watch = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const line = Number.parseFloat(getComputedStyle(entry.target).lineHeight);
      root.style.setProperty("--sky-drop", `${Math.max(0, Math.round(entry.contentRect.height - line))}px`);
    });
    if (title.current) watch.observe(title.current);
    return () => {
      watch.disconnect();
      root.style.removeProperty("--sky-drop");
    };
  }, []);

  return (
    <h1 ref={title} className={styles.greeting}>
      {children}
    </h1>
  );
}
