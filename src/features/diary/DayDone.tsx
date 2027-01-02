import { artSrc } from "@/features/health/CareArt";
import { RoutineArt } from "@/features/routines/RoutineArt";
import type { Done } from "./days";

export function DoneArt({ done }: { done: Done }) {
  return done.type === "chore" ? (
    <RoutineArt kind={done.kind!} named={done.named} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- dibujo propio, ya a su medida
    <img src={artSrc(done.type === "walk" ? "leash" : "food")} alt="" />
  );
}
