/**
 * Archivos elegidos en el perfil que todavía no llegan al formulario. Viven
 * solo en la memoria de la pestaña: si se recarga la página, se vuelven a pedir.
 */
let pending: File[] = [];

export function leavePendingFiles(files: File[]) {
  pending = files;
}

/** Los entrega una sola vez. */
export function takePendingFiles(): File[] {
  const files = pending;
  pending = [];
  return files;
}
