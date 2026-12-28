import { nextUp } from "@/features/home/next-up";
import type { Reminder } from "./reminders";

/** Lo que ya toca, y nada de otro día: hoy, lo atrasado y las citas que ya pasaron. */
export const nextNow = (reminders: readonly Reminder[]) => nextUp(reminders.filter((item) => item.days <= 0)).next;
