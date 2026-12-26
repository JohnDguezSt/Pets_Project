import { redirect } from "next/navigation";

/** La foto se elige y encuadra en una ventana, desde Perfil. */
export default function MyPhotoPage() {
  redirect("/cuenta/perfil");
}
