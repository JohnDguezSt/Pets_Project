/** Une los trozos en un solo arreglo. */
function concat(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

const ascii = (bytes: Uint8Array, from: number, length: number) => String.fromCharCode(...bytes.subarray(from, from + length));

/**
 * Quita de un JPEG los segmentos APPn (Exif con ubicación y cámara, XMP, IPTC,
 * miniatura) y los comentarios, sin tocar los píxeles. Se quedan los que hacen
 * falta para verlo bien: JFIF, el perfil de color y la marca de Adobe.
 * Devuelve null si no se entiende el archivo.
 */
export function stripJpeg(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const parts = [bytes.subarray(0, 2)];
  let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1]!;
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    const size = (bytes[at + 2]! << 8) | bytes[at + 3]!;
    if (size < 2) return null;
    let end = at + 2 + size;
    // Tras el inicio de un barrido van sus datos, hasta la siguiente marca.
    if (marker === 0xda) end = endOfScan(bytes, end);
    const isIcc = marker === 0xe2 && ascii(bytes, at + 4, 11) === "ICC_PROFILE";
    const isApp = marker >= 0xe1 && marker <= 0xef;
    if (!((isApp && marker !== 0xee && !isIcc) || marker === 0xfe)) parts.push(bytes.subarray(at, end));
    // Fin de la imagen (o archivo cortado): lo que venga pegado después no se copia.
    if (marker === 0xda && (end >= bytes.length || bytes[end + 1] === 0xd9)) {
      parts.push(Uint8Array.of(0xff, 0xd9));
      return concat(parts);
    }
    at = end;
  }
  return null;
}

/** Dentro de los datos, FF va seguido de 00 o de una marca de reinicio (D0–D7); otra cosa es el final. */
function endOfScan(bytes: Uint8Array, from: number): number {
  for (let at = from; at + 1 < bytes.length; at += 1) {
    if (bytes[at] !== 0xff) continue;
    const next = bytes[at + 1]!;
    if (next !== 0x00 && next !== 0xff && !(next >= 0xd0 && next <= 0xd7)) return at;
  }
  return bytes.length;
}

const JP2_PRIVATE = new Set(["uuid", "xml ", "uinf"]);

/**
 * Quita de un JPEG 2000 las cajas con Exif, XMP y otros datos, sin tocar la
 * imagen. Los que son solo la imagen (sin cajas) quedan igual. Devuelve null si
 * no se entiende el archivo.
 */
export function stripJp2(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (bytes[0] === 0xff && bytes[1] === 0x4f) return concat([bytes]);
  if (ascii(bytes, 4, 4) !== "jP  ") return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Uint8Array[] = [];
  let at = 0;
  while (at + 8 <= bytes.length) {
    let size = view.getUint32(at);
    // 0: hasta el final. 1: el tamaño real va en los 8 bytes siguientes.
    if (size === 0) size = bytes.length - at;
    else if (size === 1) size = at + 16 <= bytes.length ? Number(view.getBigUint64(at + 8)) : 0;
    if (size < 8 || at + size > bytes.length) return null;
    if (!JP2_PRIVATE.has(ascii(bytes, at + 4, 4))) parts.push(bytes.subarray(at, at + size));
    at += size;
  }
  return concat(parts);
}
