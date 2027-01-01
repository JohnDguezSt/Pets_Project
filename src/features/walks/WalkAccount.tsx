import { getCurrentUser } from "@/server/auth";
import { WalkOwner } from "./WalkOwner";

/** De quién es el paseo en curso de este equipo. Lee la sesión: va en <Suspense>. */
export async function WalkAccount() {
  const user = await getCurrentUser();
  return user ? <WalkOwner person={user.id} /> : null;
}
