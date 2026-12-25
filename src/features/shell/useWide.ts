"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(width >= 64rem)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Escritorio, para lo que el CSS no puede decidir solo. En el servidor, false. */
export const useWide = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
