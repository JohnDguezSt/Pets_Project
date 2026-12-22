/**
 * Foto elegida en el perfil que todavía no llega al editor. Vive solo en la
 * memoria de la pestaña: si se recarga la página, el editor vuelve a pedirla.
 */
let pending: File | null = null;

export function leavePendingPhoto(file: File) {
  pending = file;
}

/** La entrega una sola vez. */
export function takePendingPhoto(): File | null {
  const file = pending;
  pending = null;
  return file;
}
