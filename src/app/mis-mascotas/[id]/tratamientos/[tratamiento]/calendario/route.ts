import { formatDose } from "@/features/treatments/format";
import { buildIcs, icsFileName } from "@/features/treatments/ics";
import { getMessages } from "@/i18n";
import { getMyAnimal } from "@/server/animals";
import { getCurrentUser } from "@/server/auth";
import { getTreatment } from "@/server/treatments";

const t = getMessages().treatments;

/**
 * «Añadir a mi calendario»: descarga un .ics con las tomas pendientes que
 * faltan. Usa la sesión de la persona; RLS decide si puede ver el
 * tratamiento (si no, 404). No se guarda en ningún caché compartido.
 */
export async function GET(_request: Request, ctx: RouteContext<"/mis-mascotas/[id]/tratamientos/[tratamiento]/calendario">) {
  const { id, tratamiento } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return notFound();
  const [animal, found] = await Promise.all([getMyAnimal(id), getTreatment(id, tratamiento)]);
  if (animal?.status !== "active" || !found || found.treatment.status !== "active") return notFound();
  const { treatment, doses } = found;

  const now = new Date();
  const dose = formatDose(treatment.doseAmount, treatment.doseUnit, treatment.doseUnitOther);
  const route = treatment.route ? t.routesLower[treatment.route] : "";
  const events = doses
    .filter((item) => item.status === "pending" && !item.extra && new Date(item.scheduledAt) > now)
    .map((item) => ({
      uid: `${item.id}@tupet`,
      start: item.scheduledAt,
      title: t.calendar.eventTitle(treatment.medication, animal.name),
      description: t.calendar.eventDescription([dose, route].filter(Boolean).join(" ")),
    }));

  const body = buildIcs(events, t.calendar.eventTitle(treatment.medication, animal.name), now);
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${icsFileName(treatment.medication, animal.name)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function notFound() {
  return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}
