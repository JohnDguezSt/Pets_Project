/**
 * Archivo ZIP sin comprimir: fotos y PDF ya vienen comprimidos. Formato:
 * https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT
 */
export type ZipEntry = { name: string; data: Blob | string };

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let bit = 0; bit < 8; bit += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Escribe números en little-endian: [valor, bytes]. */
function header(fields: readonly (readonly [number, 2 | 4])[]): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(fields.reduce((total, [, size]) => total + size, 0));
  const view = new DataView(bytes.buffer);
  let at = 0;
  for (const [value, size] of fields) {
    if (size === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }
  return bytes;
}

/** Los nombres van en UTF-8. */
const UTF8 = 0x0800;
const VERSION = 20;
/** ZIP clásico: hasta 4 GB y 65 535 archivos. */
const MAX_BYTES = 0xffffffff;
const MAX_ENTRIES = 0xffff;

export async function zip(entries: readonly ZipEntry[], when: Date, type = "application/zip"): Promise<Blob> {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const files: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0;
  let directorySize = 0;

  for (const entry of entries) {
    const data = typeof entry.data === "string" ? new Blob([entry.data]) : entry.data;
    const name = new TextEncoder().encode(entry.name);
    const crc = crc32(new Uint8Array(await data.arrayBuffer()));
    const common = [
      [VERSION, 2], [UTF8, 2], [0, 2], [time, 2], [date, 2],
      [crc, 4], [data.size, 4], [data.size, 4], [name.length, 2], [0, 2],
    ] as const;
    const local = header([[0x04034b50, 4], ...common]);
    const central = header([[0x02014b50, 4], [VERSION, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]]);
    files.push(local, name, data);
    directory.push(central, name);
    offset += local.length + name.length + data.size;
    directorySize += central.length + name.length;
  }
  if (offset + directorySize > MAX_BYTES || entries.length > MAX_ENTRIES) throw new Error("La copia es demasiado grande");

  const end = header([
    [0x06054b50, 4], [0, 2], [0, 2], [entries.length, 2], [entries.length, 2], [directorySize, 4], [offset, 4], [0, 2],
  ]);
  return new Blob([...files, ...directory, end], { type });
}
