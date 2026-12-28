import { todayIn, toIsoDate } from "@/domain/animals/age";
import { AdSlot } from "@/features/ads/AdSlot";
import { getMyTimeZone } from "@/server/animals";
import { requireUser } from "@/server/auth";

/** El anuncio de Inicio, debajo del menú. Cuando no cabe se ve el de la página, nunca los dos. */
export async function SideAd() {
  const user = await requireUser("/");
  const today = toIsoDate(todayIn(await getMyTimeZone(user.id)));
  return <AdSlot slot="home" today={today} narrow />;
}
