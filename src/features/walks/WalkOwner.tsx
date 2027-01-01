"use client";

import { useEffect } from "react";
import { identify } from "./store";

/** No dibuja nada: trae el paseo de quien entró. */
export function WalkOwner({ person }: { person: string }) {
  useEffect(() => identify(person), [person]);
  return null;
}
