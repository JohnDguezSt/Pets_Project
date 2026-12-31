"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { DiaryPet } from "@/features/diary/DiaryScene";

/**
 * Las mascotas de la cuenta, a la mano de cualquier ventana: así cada una
 * muestra a su personaje sin que todas las pantallas tengan que pasárselo.
 */
let pets: readonly DiaryPet[] = [];
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const NONE: readonly DiaryPet[] = [];

export function KeepPets({ list }: { list: readonly DiaryPet[] }) {
  useEffect(() => {
    pets = list;
    for (const listener of listeners) listener();
  }, [list]);
  return null;
}

/** La de ese id o, sin id, la primera (o la que sigue); null si no hay o todavía no se sabe. */
export function useWindowPet(id?: string, position = 0): DiaryPet | null {
  const all = useSyncExternalStore(
    subscribe,
    () => pets,
    () => NONE,
  );
  return (id ? all.find((pet) => pet.id === id) : all[position]) ?? null;
}
