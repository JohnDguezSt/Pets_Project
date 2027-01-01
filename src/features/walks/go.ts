import { routinesFor } from "@/domain/routines/routines";
import { openWalk, type WalkDone, type WalkerOption } from "./store";

/** A pasear: van las de la rutina; se ofrecen las que suelen pasear y las demás, en «Ver más». */
export function goWalk(pets: readonly WalkerOption[], animalIds: readonly string[], today: readonly WalkDone[] = []) {
  const goes = (one: WalkerOption) => animalIds.includes(one.id);
  const usual = (one: WalkerOption) => goes(one) || routinesFor(one.careGroup).includes("walk");
  const sorted = pets.toSorted((a, b) => Number(goes(b)) - Number(goes(a)));
  openWalk({ usual: sorted.filter(usual), rest: sorted.filter((one) => !usual(one)), today }, sorted.filter(goes).map((one) => one.id));
}
