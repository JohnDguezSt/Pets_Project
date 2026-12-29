import { redirect } from "next/navigation";

/** Solo redirige: no hay nada que adelantar. */
export const instant = false;

/** «Comida» en Registrar: su plato se arma en «Día a día», dentro del perfil. */
export default async function FoodScreen({ params }: PageProps<"/mis-mascotas/[id]/comida">) {
  const { id } = await params;
  redirect(`/mis-mascotas/${encodeURIComponent(id)}?vista=dia&plato=1`);
}
