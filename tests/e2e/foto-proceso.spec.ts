import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { processPhoto } from "../../src/server/photo-processing";

/** Proceso de la foto en el servidor: no necesita navegador. */

/** JPEG de prueba con orientación, GPS, cámara y fecha en EXIF. */
async function fotoConMetadatos(width = 800, height = 600) {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 40 } } })
    .jpeg()
    .withExif({
      IFD0: { Make: "CamaraPrueba", Model: "Modelo X", DateTime: "2025:06:01 10:00:00" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "23/1 13/1 0/1", GPSLongitudeRef: "W", GPSLongitude: "106/1 25/1 0/1" },
    })
    .withMetadata({ orientation: 6 })
    .toBuffer();
}

test("la foto de entrada sí trae metadatos (control de la prueba)", async () => {
  const meta = await sharp(await fotoConMetadatos()).metadata();
  expect(meta.exif).toBeDefined();
  expect(meta.exif!.toString("latin1")).toContain("CamaraPrueba");
  expect(meta.orientation).toBe(6);
});

test("quita todos los metadatos y guarda WebP en dos tamaños", async () => {
  const result = await processPhoto(await fotoConMetadatos(3000, 2000));
  expect(typeof result).toBe("object");
  if (typeof result !== "object") return;

  for (const [nombre, buffer] of Object.entries(result)) {
    const meta = await sharp(buffer).metadata();
    expect(meta.format, nombre).toBe("webp");
    expect(meta.exif, `${nombre}: sin EXIF`).toBeUndefined();
    expect(meta.xmp, `${nombre}: sin XMP`).toBeUndefined();
    expect(meta.icc, `${nombre}: sin perfil ICC`).toBeUndefined();
    expect(meta.orientation, `${nombre}: sin orientación`).toBeUndefined();
    expect(buffer.toString("latin1")).not.toContain("CamaraPrueba");
  }

  // Orientación 6 = girada 90°: la foto de 3000×2000 queda vertical.
  const grande = await sharp(result.grande).metadata();
  expect([grande.width, grande.height]).toEqual([800, 1200]);
  const miniatura = await sharp(result.miniatura).metadata();
  expect([miniatura.width, miniatura.height]).toEqual([320, 320]);
});

test("no agranda fotos pequeñas", async () => {
  const result = await processPhoto(
    await sharp({ create: { width: 400, height: 300, channels: 3, background: "#808080" } }).png().toBuffer(),
  );
  if (typeof result !== "object") throw new Error(String(result));
  const meta = await sharp(result.grande).metadata();
  expect([meta.width, meta.height]).toEqual([400, 300]);
});

test("rechaza archivos vacíos, demasiado grandes o que no son fotos aceptadas", async () => {
  expect(await processPhoto(Buffer.alloc(0))).toBe("empty");
  expect(await processPhoto(Buffer.alloc(4 * 1024 * 1024))).toBe("tooLarge");
  expect(await processPhoto(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBe("format");
  expect(await processPhoto(Buffer.from("no es una imagen"))).toBe("format");
  const gif = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#000" } }).gif().toBuffer();
  expect(await processPhoto(gif)).toBe("format");
});
