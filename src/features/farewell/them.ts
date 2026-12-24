import type { AnimalDetail } from "@/server/animals";

/** «despedirla» o «despedirlo», según su sexo. */
export type Them = "la" | "lo";
export const themOf = (animal: Pick<AnimalDetail, "sex">): Them => (animal.sex === "female" ? "la" : "lo");
