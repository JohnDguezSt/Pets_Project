import type { IconName } from "@/design-system/icons";
import type { HealthRecord } from "@/server/health";

export const kindIcons: Record<HealthRecord["kind"], IconName> = { vaccine: "syringe", parasite: "shieldCheck", weight: "weight", note: "stickyNote", visit: "stethoscope" };
