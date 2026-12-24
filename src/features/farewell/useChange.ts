"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { getMessages } from "@/i18n";
import type { ActionError } from "./form-state";

/** Archiva o trae de vuelta y, si salió bien, abre la pantalla que sigue. */
export function useChange() {
  const router = useRouter();
  const [error, setError] = useState<ActionError>(null);
  const [pending, run] = useTransition();
  const change = (action: () => Promise<ActionError>, next: string) =>
    run(async () => {
      const problem = await action().catch(() => getMessages().farewell.failed);
      setError(problem);
      if (!problem) router.push(next);
    });
  return { change, pending, error, clearError: () => setError(null) };
}
