import { redirect } from "next/navigation";

/** Las fotos se agregan y encuadran en una ventana del perfil; los enlaces de antes llegan a su pestaña. */
export default async function AnimalPhotoPage({ params }: PageProps<"/mis-mascotas/[id]/foto">) {
  const { id } = await params;
  redirect(`/mis-mascotas/${encodeURIComponent(id)}?vista=fotos`);
}
