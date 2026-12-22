/** Las cámaras guardan los metadatos al inicio del archivo. */
const HEAD_BYTES = 256 * 1024;
const JPEG = 0xffd8;
const APP1 = 0xffe1;
const START_OF_SCAN = 0xffda;
const EXIF = 0x45786966;
/** Etiquetas EXIF: bloque de la cámara, día en que se tomó y día en que se digitalizó. */
const EXIF_IFD = 0x8769;
const DATE_ORIGINAL = 0x9003;
const DATE_DIGITIZED = 0x9004;

/** Día de los metadatos EXIF («2024:05:17 …» → «2024-05-17»). No lee la ubicación ni nada más. */
function exifDay(view: DataView, start: number): string | null {
  const little = view.getUint16(start) === 0x4949;
  const u16 = (offset: number) => view.getUint16(start + offset, little);
  const u32 = (offset: number) => view.getUint32(start + offset, little);
  const find = (directory: number, tag: number): number | null => {
    const entries = u16(directory);
    for (let index = 0; index < entries; index += 1) {
      const entry = directory + 2 + index * 12;
      if (u16(entry) === tag) return u32(entry + 8);
    }
    return null;
  };
  const camera = find(u32(4), EXIF_IFD);
  const at = camera ? (find(camera, DATE_ORIGINAL) ?? find(camera, DATE_DIGITIZED)) : null;
  if (!at) return null;
  const text = String.fromCharCode(...new Uint8Array(view.buffer, view.byteOffset + start + at, 10));
  return /^\d{4}:\d{2}:\d{2}$/.test(text) ? text.replaceAll(":", "-") : null;
}

/**
 * Día en que se tomó una foto JPEG (AAAA-MM-DD), o null si no lo trae: pasa con
 * las que llegan por mensajería y con las capturas. Se lee en el dispositivo,
 * antes de que el editor borre los metadatos; solo viaja la fecha.
 */
export async function readTakenOn(file: Blob): Promise<string | null> {
  try {
    const view = new DataView(await file.slice(0, HEAD_BYTES).arrayBuffer());
    if (view.getUint16(0) !== JPEG) return null;
    let at = 2;
    while (at + 10 < view.byteLength) {
      const marker = view.getUint16(at);
      if (marker >> 8 !== 0xff || marker === START_OF_SCAN) return null;
      if (marker === APP1 && view.getUint32(at + 4) === EXIF) return exifDay(view, at + 10);
      at += 2 + view.getUint16(at + 2);
    }
  } catch {
    // Metadatos cortados o mal formados: como si no trajera fecha.
  }
  return null;
}
