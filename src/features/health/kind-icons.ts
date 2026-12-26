import type { IconName } from "@/design-system/icons";
import type { HealthKind } from "./form-state";

export const kindIcons: Record<HealthKind, IconName> = { vaccine: "syringe", weight: "weight", note: "stickyNote" };
