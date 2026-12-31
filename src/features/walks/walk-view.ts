import type { DiaryPet } from "@/features/diary/DiaryScene";
import { formatTime } from "@/features/treatments/format";
import type { Walk } from "@/server/walks";
import type { WalkDone } from "./store";

/** «18:05», en la hora del teléfono. */
export const walkTime = (instant: number): string => {
  const date = new Date(instant);
  return formatTime(`${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`);
};

/** Un paseo guardado, con las mascotas que la persona alcanza a ver. */
export const walkView = (walk: Walk, pets: readonly DiaryPet[]): WalkDone => ({
  id: walk.id,
  kind: "past",
  pets: pets.filter((pet) => walk.animalIds.includes(pet.id)),
  startedAt: Date.parse(walk.startedAt),
  seconds: walk.seconds,
  mine: walk.mine,
});
