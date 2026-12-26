import { redirect } from "next/navigation";

/** Se elimina en una ventana, desde Tus datos. */
export default function DeleteAccountPage() {
  redirect("/cuenta/datos");
}
