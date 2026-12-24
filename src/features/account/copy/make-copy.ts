import { documentFiles } from "@/features/documents/document-files";
import { getMessages } from "@/i18n";
import type { CopyData } from "./data";
import { workbook } from "./workbook";
import { zip, type ZipEntry } from "./zip";

/** Descargas a la vez. */
const LANES = 4;

export type Copy = { file: File; /** Archivos que no se pudieron descargar. */ missing: number };

/** Lo intenta dos veces: una falla de la red no deja fuera una foto. */
async function twice<Result>(task: () => Promise<Result>, signal: AbortSignal): Promise<Result | null> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    signal.throwIfAborted();
    try {
      return await task();
    } catch {
      signal.throwIfAborted();
    }
  }
  return null;
}

/** Arma la copia en el dispositivo: la hoja de cálculo y, si se pidieron, las fotos y los documentos. */
export async function makeCopy(
  wanted: { photos: boolean; documents: boolean },
  signal: AbortSignal,
  onProgress: (done: number, total: number) => void,
): Promise<Copy> {
  const t = getMessages().account.data.copy;
  const response = await fetch("/cuenta/datos/copia", { signal, cache: "no-store" });
  if (!response.ok) throw new Error(`No se pudieron leer los datos: ${response.status}`);
  const data = (await response.json()) as CopyData;
  const now = new Date();

  const tasks: (() => Promise<ZipEntry[]>)[] = [
    ...(wanted.photos
      ? data.photos.map(({ src, name }) => async () => {
          const photo = await fetch(src, { signal });
          if (!photo.ok) throw new Error(`No se pudo descargar la foto: ${photo.status}`);
          return [{ name, data: await photo.blob() }];
        })
      : []),
    ...(wanted.documents
      ? data.documents.map((item) => async () => {
          const files = await documentFiles(item, item.petName);
          return files.map((file, index) => ({
            name: `${item.folder}${files.length > 1 ? `-${index + 1}` : ""}.pdf`,
            data: file,
          }));
        })
      : []),
  ];

  const results: (ZipEntry[] | null)[] = [];
  let next = 0;
  let done = 0;
  onProgress(0, tasks.length);
  await Promise.all(
    Array.from({ length: LANES }, async () => {
      while (next < tasks.length) {
        const index = next;
        next += 1;
        results[index] = await twice(tasks[index]!, signal);
        done += 1;
        onProgress(done, tasks.length);
      }
    }),
  );

  const entries = [
    { name: t.workbook, data: await workbook(data.sheets, now) },
    ...results.flatMap((files) => files ?? []),
  ];
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
  const file = new File([await zip(entries, now)], `${t.fileName(day)}.zip`, { type: "application/zip" });
  signal.throwIfAborted();
  return { file, missing: results.filter((files) => files === null).length };
}
