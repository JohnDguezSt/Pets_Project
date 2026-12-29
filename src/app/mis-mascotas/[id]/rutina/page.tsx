import { redirect } from "next/navigation";

/** Solo redirige: no hay nada que adelantar. */
export const instant = false;

/** «Rutina» en Registrar: se arma en «Día a día», dentro del perfil. */
export default async function RoutineScreen({ params }: PageProps<"/mis-mascotas/[id]/rutina">) {
  const { id } = await params;
  redirect(`/mis-mascotas/${encodeURIComponent(id)}?vista=dia&rutina=1`);
}
