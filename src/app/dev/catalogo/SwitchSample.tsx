"use client";

import { useState } from "react";
import { Switch } from "@/design-system/primitives";

export function SwitchSample({ label, hint, initial = false }: { label: string; hint?: string; initial?: boolean }) {
  const [on, setOn] = useState(initial);
  return <Switch label={label} hint={hint} checked={on} onCheckedChange={setOn} />;
}
