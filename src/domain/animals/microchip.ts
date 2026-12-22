/** Quita espacios y guiones y pasa a mayúsculas, como se guarda en la base. */
export function normalizeMicrochip(text: string): string {
  return text.replace(/[\s-]/g, "").toUpperCase();
}

/** 15 dígitos (ISO 11784), o 9 o 10 letras y números en los chips antiguos. */
export function isValidMicrochip(microchip: string): boolean {
  return /^(\d{15}|[0-9A-Z]{9,10})$/.test(microchip);
}

/** «900 0000 0012 3456»: agrupa los 15 dígitos para poder leerlos. */
export function formatMicrochip(microchip: string): string {
  return microchip.replace(/^(\d{3})(\d{4})(\d{4})(\d{4})$/, "$1 $2 $3 $4");
}
