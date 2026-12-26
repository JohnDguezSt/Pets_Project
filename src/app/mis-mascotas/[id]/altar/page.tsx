import { redirect } from "next/navigation";

/** El altar se arregla dentro de su recuerdo; los enlaces de antes llegan ahí con los adornos abiertos. */
export default async function AltarPage({ params }: PageProps<"/mis-mascotas/[id]/altar">) {
  const { id } = await params;
  redirect(`/mis-mascotas/${encodeURIComponent(id)}?altar=1`);
}
