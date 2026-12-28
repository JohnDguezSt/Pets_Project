import { todayIn, toIsoDate } from "@/domain/animals/age";
import { AdSlot } from "@/features/ads/AdSlot";
import type { AdSlot as Slot } from "@/features/ads/campaigns";
import { getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";

/** El anuncio de Inicio o del perfil, debajo del menú. Cuando no cabe se ve el de la página, nunca los dos. */
export async function SideAd({ slot = "home" }: { slot?: Slot }) {
  const user = await requireUser("/");
  const today = toIsoDate(todayIn(await getMyTimeZone(user.id)));
  return <AdSlot slot={slot} today={today} narrow />;
}
