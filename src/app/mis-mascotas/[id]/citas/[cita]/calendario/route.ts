import { todayIn, toIsoDate } from "@/domain/animals/age";
import { zonedToUtc } from "@/features/agenda/zoned";
import { buildIcs, icsFileName } from "@/features/treatments/ics";
import { vetOf } from "@/features/visits/visit-view";
import { getMessages } from "@/i18n";
import { getMyAnimal } from "@/server/animals";
import { getAppointment } from "@/server/appointments";
import { getCurrentUser } from "@/server/auth";
import { listMyVeterinarians } from "@/server/veterinarians";

const t = getMessages().visits;

/**
 * «Añadir a mi calendario»: descarga un .ics con la cita. Usa la sesión de la
 * persona; RLS decide si puede verla (si no, 404). No se guarda en ningún
 * caché compartido.
 */
export async function GET(_request: Request, ctx: RouteContext<"/mis-mascotas/[id]/citas/[cita]/calendario">) {
  const { id, cita } = await ctx.params;
  if (!(await getCurrentUser())) return notFound();
  const [animal, visit, vets] = await Promise.all([getMyAnimal(id), getAppointment(id, cita), listMyVeterinarians()]);
  if (animal?.status !== "active" || visit?.status !== "scheduled" || visit.date < toIsoDate(todayIn(visit.timeZone))) return notFound();

  const vet = vetOf(visit, vets);
  const title = t.calendar.title(t.titles[visit.reason], animal.name);
  const questions = visit.questions.length > 0 ? [t.calendar.questions, ...visit.questions.map((question, index) => `${index + 1}. ${question}`)] : [];
  const body = buildIcs(
    [
      {
        uid: `${visit.id}@tupet`,
        sequence: visit.version,
        start: visit.time ? zonedToUtc(visit.date, visit.time, visit.timeZone) : visit.date,
        minutes: 60,
        // Un día antes y, si tiene hora, también dos horas antes. Sin hora, la víspera a las 9:00.
        alarms: visit.time ? ["-P1D", "-PT2H"] : ["-PT15H"],
        title,
        description: [visit.detail, ...questions].filter(Boolean).join("\n"),
        location: [vet?.name ?? visit.veterinarian, vet?.clinic, vet?.address].filter(Boolean).join(", "),
      },
    ],
    title,
  );
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${icsFileName(t.page.title, animal.name, visit.date)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function notFound() {
  return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}
