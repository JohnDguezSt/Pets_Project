/** Límites de los documentos (decisión D1, 2026-12-22). La base los vuelve a comprobar. */
export const MAX_SHEETS = 10;
/** Lo que se guarda de cada PDF, ya comprimido. */
export const MAX_PDF_BYTES = 4 * 1024 * 1024;
export const TITLE_MAX = 80;
export const PROVIDER_MAX = 120;

export const DOCUMENT_KINDS = ["prescription", "study", "vaccination_card", "other"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

const MB = 1024 * 1024;

/** «1.2 MB» o «340 KB». */
export function formatBytes(bytes: number): string {
  return bytes < 0.1 * MB ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / MB).toFixed(1).replace(/\.0$/, "")} MB`;
}

export type Usage = { used: number; limit: number };

/** Con el 90 % ocupado se avisa, antes de que algo ya no quepa. */
export const isAlmostFull = ({ used, limit }: Usage) => used >= limit * 0.9;

/** Un PDF empieza con «%PDF-»; algunos traen unos bytes antes. */
export function looksLikePdf(bytes: Uint8Array): boolean {
  return new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-");
}
