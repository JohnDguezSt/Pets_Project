import { type PDFImage, PDFDocument, PDFName, StandardFonts } from "@cantoo/pdf-lib";
import { expect, test, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { fechaEnFrase, parte, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Documentos de una mascota (hito 4) contra Supabase LOCAL (con Storage).
 * Crean cuentas con correo, así que corren solo en el proyecto de escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const XMP =
  '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" dc:source="XMPSECRETO"/></rdf:RDF></x:xmpmeta>';

/** Hoja con ubicación GPS, cámara y XMP. Con ruido pesa como un escaneo de verdad. */
async function hojaConDatos(ancho = 900, alto = 1200, fondo = "#e8e2d4", ruido = false) {
  return sharp({
    create: {
      width: ancho,
      height: alto,
      channels: 3,
      background: fondo,
      ...(ruido ? { noise: { type: "gaussian" as const, mean: 150, sigma: 14 } } : {}),
    },
  })
    .jpeg({ quality: 92 })
    .withExif({
      IFD0: { Make: "CamaraSECRETA", Model: "Modelo X" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "23/1 13/1 0/1", GPSLongitudeRef: "W", GPSLongitude: "106/1 25/1 0/1" },
    })
    .withXmp(XMP)
    .toBuffer();
}

const foto = async (nombre: string, fondo?: string) => ({
  name: nombre,
  mimeType: "image/jpeg",
  buffer: await hojaConDatos(900, 1200, fondo),
});
const pdf = (nombre: string, buffer: Buffer) => ({ name: nombre, mimeType: "application/pdf", buffer });

type Archivo = { name: string; mimeType: string; buffer: Buffer };

/** En escritorio se agregan en la ventana del perfil (ventana-registros.spec.ts); aquí, las pantallas del teléfono. */
const TELEFONO = { width: 390, height: 844 };

/** Elige archivos en «Agregar documento» (ventana o pantalla). */
async function elegirArchivos(page: Page, opcion: RegExp, archivos: Archivo[]) {
  const selector = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: opcion }).click();
  await (await selector).setFiles(archivos);
}

const abrirPestana = (page: Page, id: string) => page.goto(`/mis-mascotas/${id}?vista=documentos`);

/** Next conserva oculta la pantalla anterior: se usa el campo que se ve. */
const campoNombre = (page: Page) => page.getByLabel(/^Nombre/).filter({ visible: true });

async function pdfGuardado(page: Page) {
  await page.getByRole("button", { name: /Estudio del/ }).click();
  const enlace = page.getByRole("link", { name: "Abrir PDF" });
  const respuesta = await page.request.get((await enlace.getAttribute("href"))!);
  expect(respuesta.headers()["content-type"]).toBe("application/pdf");
  return respuesta.body();
}

test("cartilla con fotos: se guardan sin metadatos, se ven en grande y se eliminan", async ({ page }) => {
  // El navegador de pruebas no tiene menú de compartir.
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      document.documentElement.dataset.enviado = data?.files?.map((file) => file.name).join();
    };
  });
  await crearCuentaConfirmada(page, correoDePrueba("documentos"));
  const id = await registrarMascota(page, { nombre: "Max", especie: "Perro" });
  await page.setViewportSize(TELEFONO);
  await abrirPestana(page, id);
  await expect(page.getByRole("tab", { name: "Documentos" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("link", { name: /Cartilla.*Toma foto a cada hoja/ })).toBeVisible();
  await sinViolaciones(page);

  await page.getByRole("button", { name: "Agregar documento" }).click();
  await sinViolaciones(page);
  await elegirArchivos(page, /Elegir fotos/, [await foto("1.jpg"), await foto("2.jpg", "#36aaa3")]);
  await expect(page.getByRole("button", { name: "¿Qué es?: su cartilla" })).toBeVisible();
  await expect(page.getByText("2 de 10.")).toBeVisible();
  // Una cartilla no pide nombre ni fecha.
  await expect(page.getByRole("button", { name: /^Fecha del documento/ })).toHaveCount(0);
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Guardar documento" }).click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Documento guardado." })).toBeVisible();
  await expect(page.getByText(/2 hojas · actualizada el/)).toBeVisible();

  // Más hojas se agregan a la misma cartilla.
  await page.getByRole("button", { name: "Agregar documento" }).click();
  await elegirArchivos(page, /Elegir fotos/, [await foto("3.jpg", "#ffad32")]);
  await parte(page, "¿Qué es?");
  await page.getByRole("radio", { name: "Cartilla" }).check();
  await expect(page.getByText("Max ya tiene cartilla. Estas hojas se agregan a ella.")).toBeVisible();
  await page.getByRole("button", { name: "Agregar a la cartilla" }).click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Hojas agregadas a su cartilla." })).toBeVisible();
  await expect(page.getByText(/3 hojas · actualizada el/)).toBeVisible();

  await page.getByRole("link", { name: /^Cartilla.*3 hojas/ }).click();
  await expect(page).toHaveURL(/\/cartilla$/);
  await expect(page.getByText("de 10 hojas")).toBeVisible();
  await sinViolaciones(page);
  await page.getByRole("button", { name: /^Hoja 1/ }).click();
  const visor = page.getByRole("dialog", { name: "Cartilla de vacunación" });
  const hoja = visor.getByRole("img", { name: "Hoja 1 de 3" });
  await expect(hoja).toBeVisible();
  const respuesta = await page.request.get((await hoja.getAttribute("src"))!);
  expect(respuesta.headers()["cache-control"]).toContain("private");
  const meta = await sharp(await respuesta.body()).metadata();
  expect(meta).toMatchObject({ format: "webp", width: 900, height: 1200 });
  expect(meta.exif).toBeUndefined();
  expect(meta.xmp).toBeUndefined();
  await sinViolaciones(page);
  await visor.getByRole("button", { name: "Ver hoja 3" }).click();
  await expect(visor.getByRole("img", { name: "Hoja 3 de 3" })).toBeInViewport();

  // Enviar pasa el mismo archivo al menú del dispositivo, y Descargar lo guarda: las hojas juntas en un solo PDF.
  await visor.getByRole("button", { name: "Opciones" }).click();
  await page.getByRole("button", { name: /Enviar/ }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.enviado)).toBe("cartilla-de-vacunacion-max.pdf");
  await visor.getByRole("button", { name: "Opciones" }).click();
  const descarga = page.waitForEvent("download");
  await page.getByRole("dialog").getByRole("button", { name: "Descargar" }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toBe("cartilla-de-vacunacion-max.pdf");
  const trozos: Buffer[] = [];
  for await (const trozo of await archivo.createReadStream()) trozos.push(trozo as Buffer);
  expect((await PDFDocument.load(Buffer.concat(trozos))).getPageCount()).toBe(3);

  await visor.getByRole("button", { name: "Opciones" }).click();
  await page.getByRole("button", { name: "Eliminar" }).click();
  const pregunta = page.getByRole("dialog", { name: "¿Eliminar este documento?" });
  await sinViolaciones(page);
  await pregunta.getByRole("button", { name: "Eliminar" }).click();
  await expect(page.getByRole("heading", { name: "Empieza por su cartilla" })).toBeVisible();
  await sinViolaciones(page);
  // Se borró de verdad, no solo de la lista.
  expect((await page.request.get(respuesta.url())).status()).toBe(404);
});

test("cartilla: agregar hojas y anotar una vacuna sin salir de la pantalla; nadie más la ve", async ({ page, browser }) => {
  await crearCuentaConfirmada(page, correoDePrueba("cartilla"));
  const id = await registrarMascota(page, { nombre: "Max", especie: "Perro" });
  await page.goto(`/mis-mascotas/${id}/cartilla`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Agregar la primera hoja" }).click();
  const ventana = page.getByRole("dialog").filter({ visible: true });
  await elegirArchivos(page, /Arrastra aquí fotos/, [await foto("1.jpg"), await foto("2.jpg", "#36aaa3")]);
  await expect(ventana.getByRole("button", { name: "¿Qué es?: su cartilla" })).toBeVisible();
  await ventana.getByRole("button", { name: "Guardar documento" }).click();
  await expect(page).toHaveURL(/\/cartilla\?documento=/);
  await expect(page.getByRole("button", { name: /^Hoja 2/ })).toBeVisible();

  await page.getByRole("link", { name: "Anotar una vacuna" }).click();
  await parte(ventana, "Vacuna");
  await ventana.getByRole("combobox", { name: "Vacuna" }).fill("Rabia");
  await page.keyboard.press("Tab");
  await fechaEnFrase(page, "¿Cuándo se la pusieron?", "2026-01-10");
  await ventana.getByRole("button", { name: "Guardar vacuna" }).click();
  await expect(page).toHaveURL(/\/cartilla$/);
  await expect(page.locator("[data-toast]")).toHaveText("Vacuna guardada.");
  await expect(page.getByRole("link", { name: /Rabia/ })).toBeVisible();
  await sinViolaciones(page);

  // Se abre en la hoja que se tocó.
  await page.getByRole("button", { name: /^Hoja 2/ }).click();
  await expect(page.getByRole("dialog", { name: "Cartilla de vacunación" }).getByRole("img", { name: "Hoja 2 de 2" })).toBeInViewport();

  const otra = await (await browser.newContext({ baseURL: "http://localhost:3100" })).newPage();
  await crearCuentaConfirmada(otra, correoDePrueba("cartilla-ajena"));
  await otra.goto(`/mis-mascotas/${id}/cartilla`);
  await expect(otra.getByRole("heading", { level: 1, name: "No encontramos este animal" })).toBeVisible();
});

test("receta desde «Registrar»: girar, editar sus datos y hojas, y filtrar", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("documentos-receta"));
  const id = await registrarMascota(page, { nombre: "Luna", especie: "Gato" });
  await page.setViewportSize(TELEFONO);
  await page.goto(`/mis-mascotas/${id}`);
  await page.getByRole("button", { name: "Registro rápido" }).click();
  await page.getByRole("link", { name: /Documento/ }).click();
  await expect(page.getByRole("dialog", { name: "Documento de Luna" })).toBeVisible();

  // Un archivo que no es foto ni PDF se explica y no rompe nada.
  await elegirArchivos(page, /Elegir fotos/, [{ name: "roto.jpg", mimeType: "image/jpeg", buffer: Buffer.from("no es foto") }]);
  await expect(page.getByText(/No pudimos leer «roto\.jpg»/)).toBeVisible();
  await elegirArchivos(page, /Elegir fotos/, [await foto("receta.jpg")]);
  await expect(page.getByRole("button", { name: "¿Qué es?: una receta" })).toBeVisible();
  await page.getByRole("button", { name: "Hoja 1" }).click();
  await page.getByRole("button", { name: "Girar" }).click();
  await expect(page.getByRole("button", { name: "Guardar documento" })).toBeEnabled();
  await page.getByRole("button", { name: "Ponerle nombre" }).click();
  await campoNombre(page).fill("Receta de amoxicilina");
  await parte(page, "Veterinario o clínica");
  await page.getByRole("combobox", { name: /^Veterinario o clínica/ }).fill("Clínica Patitas");
  await page.getByRole("button", { name: "Guardar documento" }).click();

  const tarjeta = page.getByRole("button", { name: /Receta de amoxicilina.*Clínica Patitas.*1 hoja/ });
  await expect(tarjeta).toBeVisible();
  await page.getByRole("button", { name: "Estudios" }).click();
  await expect(page.getByText("No hay documentos de este tipo.")).toBeVisible();
  await page.getByRole("button", { name: "Todos" }).click();
  await tarjeta.click();
  const hoja = page.getByRole("img", { name: "Hoja 1 de 1" });
  const girada = await sharp(await (await page.request.get((await hoja.getAttribute("src"))!)).body()).metadata();
  expect([girada.width, girada.height]).toEqual([1200, 900]);

  await page.getByRole("button", { name: "Opciones" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Editar datos" }).click();
  await expect(campoNombre(page)).toHaveValue("Receta de amoxicilina");
  await sinViolaciones(page);
  await campoNombre(page).fill("");
  // Cambiar su única hoja por otra: nunca queda sin hojas.
  await page.getByRole("button", { name: "Hoja 1" }).click();
  await page.getByRole("button", { name: "Cambiar" }).click();
  await elegirArchivos(page, /Elegir fotos/, [await foto("otra.jpg", "#5b3fc4")]);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Cambios guardados." })).toBeVisible();
  await expect(page.getByRole("button", { name: /Receta del \d+ \w+.*1 hoja/ })).toBeVisible();

  // Volver a «Registrar → Documento» empieza de cero.
  await page.getByRole("tab", { name: "Resumen" }).click();
  await page.getByRole("button", { name: "Registro rápido" }).click();
  await page.getByRole("link", { name: /Documento/ }).click();
  await expect(page.getByRole("button", { name: /Tomar foto/ }).filter({ visible: true })).toBeVisible();
});

test("PDF: se comprime y pierde sus datos ocultos sin tocar el texto", async ({ page }) => {
  const documento = await PDFDocument.create();
  documento.setAuthor("AutorSECRETO");
  documento.setProducer("ProgramaSECRETO");
  const letra = await documento.embedFont(StandardFonts.Helvetica);
  const imagenes: PDFImage[] = [];
  // Una pesada (se reduce) y una ligera (solo se limpia).
  for (const lado of [2600, 120]) imagenes.push(await documento.embedJpg(await hojaConDatos(lado, lado, "#99aabb", lado > 1000)));
  const pagina = documento.addPage([612, 792]);
  pagina.drawImage(imagenes[0]!, { x: 50, y: 200, width: 500, height: 500 });
  pagina.drawImage(imagenes[1]!, { x: 50, y: 60, width: 80, height: 80 });
  pagina.drawText("Hemoglobina 14.2", { x: 200, y: 80, font: letra });
  documento.catalog.set(
    PDFName.of("Metadata"),
    documento.context.register(documento.context.stream("<x>XMPSECRETO</x>", { Type: "Metadata", Subtype: "XML" })),
  );
  await documento.attach(Buffer.from("AdjuntoSECRETO"), "nota.txt", { mimeType: "text/plain" });
  const original = Buffer.from(await documento.save({ useObjectStreams: false }));
  expect(original.toString("latin1")).toMatch(/SECRET/);

  await crearCuentaConfirmada(page, correoDePrueba("documentos-pdf"));
  const id = await registrarMascota(page, { nombre: "Kira", especie: "Perro" });
  await page.setViewportSize(TELEFONO);
  await abrirPestana(page, id);
  await page.getByRole("button", { name: "Agregar documento" }).click();
  await elegirArchivos(page, /Elegir PDF/, [pdf("analisis.pdf", original)]);
  await expect(page.getByText(/«analisis\.pdf» traía archivos adjuntos/)).toBeVisible();
  await parte(page, "¿Qué es?");
  await page.getByRole("radio", { name: "Estudio" }).check();
  await page.getByRole("button", { name: "Guardar documento" }).click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Documento guardado." })).toBeVisible();

  const guardado = await pdfGuardado(page);
  expect(guardado.length).toBeLessThan(original.length * 0.6);
  const abierto = await PDFDocument.load(guardado, { updateMetadata: false });
  expect(abierto.getAuthor()).toBeUndefined();
  expect(abierto.getProducer()).toBeUndefined();
  expect(abierto.getPageCount()).toBe(1);
  // Se vuelve a guardar sin comprimir para buscar en todo su contenido.
  const plano = Buffer.from(await abierto.save({ useObjectStreams: false })).toString("latin1");
  expect(plano).not.toMatch(/SECRET/);
  expect(plano).not.toContain("Exif");
  expect(plano.match(/\/Subtype \/Image/g)).toHaveLength(2);
  expect(plano).toContain("Helvetica");
});

test("PDF con contraseña o demasiado pesado: se avisa antes de guardar", async ({ page }) => {
  const protegido = await PDFDocument.create();
  protegido.addPage().drawText("Privado");
  protegido.encrypt({ ownerPassword: "duena", userPassword: "usuaria" });
  const cerrado = Buffer.from(await protegido.save());

  await crearCuentaConfirmada(page, correoDePrueba("documentos-aviso"));
  const id = await registrarMascota(page, { nombre: "Nala", especie: "Gato" });
  await page.goto(`/mis-mascotas/${id}/documentos/nuevo`);
  // Datos al azar: no hay nada que comprimir.
  const enorme = await PDFDocument.create();
  enorme.catalog.set(PDFName.of("Peso"), enorme.context.register(enorme.context.stream(randomBytes(5 * 1024 * 1024))));
  const pesado = Buffer.from(await enorme.save());
  await elegirArchivos(page, /Elegir PDF/, [pdf("pesado.pdf", pesado)]);
  await expect(page.getByText(/«pesado\.pdf» pesa 5(\.\d)? MB aun comprimido/)).toBeVisible();

  await elegirArchivos(page, /Elegir PDF/, [pdf("cerrado.pdf", cerrado)]);
  await expect(page.getByText(/«cerrado\.pdf» tiene firma o contraseña.*conservará sus datos ocultos/)).toBeVisible();
  await parte(page, "¿Qué es?");
  await page.getByRole("radio", { name: "Estudio" }).check();
  await page.getByRole("button", { name: "Guardar documento" }).click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Documento guardado." })).toBeVisible();
  expect((await pdfGuardado(page)).equals(cerrado)).toBe(true);
});

test("otra cuenta no ve el documento ni su archivo, aunque tenga el enlace", async ({ browser }) => {
  const a = await (await browser.newContext({ timezoneId: "America/Mazatlan" })).newPage();
  await crearCuentaConfirmada(a, correoDePrueba("documentos-a"));
  const id = await registrarMascota(a, { nombre: "Privada", especie: "Perro" });
  await a.goto(`/mis-mascotas/${id}/documentos/nuevo`);
  await elegirArchivos(a, /Arrastra aquí/, [await foto("receta.jpg")]);
  await a.getByRole("button", { name: "Guardar documento" }).click();
  await a.getByRole("button", { name: /Receta del/ }).click();
  const src = (await a.getByRole("img", { name: "Hoja 1 de 1" }).getAttribute("src"))!;
  expect((await a.request.get(src)).status()).toBe(200);

  const b = await (await browser.newContext({ timezoneId: "America/Mazatlan" })).newPage();
  expect((await b.request.get(src)).status()).toBe(404);
  await crearCuentaConfirmada(b, correoDePrueba("documentos-b"));
  expect((await b.request.get(src)).status()).toBe(404);
  await b.goto(`/mis-mascotas/${id}/documentos/nuevo`);
  await expect(b.getByRole("heading", { level: 1, name: "No encontramos este animal" })).toBeVisible();
});

test("las sugerencias de veterinario no tapan «Guardar documento»", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("documentos-lista"));
  const id = await registrarMascota(page, { nombre: "Luna", especie: "Gato" });
  await page.setViewportSize(TELEFONO);
  await page.goto(`/mis-mascotas/${id}`);
  await page.getByRole("button", { name: "Registro rápido" }).click();
  await page.getByRole("link", { name: /Documento/ }).click();
  await elegirArchivos(page, /Elegir fotos/, [await foto("receta.jpg")]);
  const guardar = page.getByRole("button", { name: "Guardar documento" });
  await expect(guardar).toBeEnabled();

  // El campo queda justo encima del botón: hacia abajo, la lista lo taparía.
  await parte(page, "Veterinario o clínica");
  const campo = page.getByRole("combobox", { name: /^Veterinario o clínica/ });
  const boton = (await guardar.boundingBox())!;
  await campo.evaluate((input, top) => {
    let area = input.parentElement!;
    while (getComputedStyle(area).overflowY !== "auto") area = area.parentElement!;
    area.scrollTop += input.getBoundingClientRect().bottom - top + 40;
  }, boton.y);
  await campo.fill("Clínica Patitas");
  const lista = page.getByRole("listbox", { name: /^Veterinario o clínica/ });
  await expect(lista).toBeVisible();
  // Quieta, y sin encimarse con el botón, esté arriba o abajo del campo.
  await expect(async () => {
    const [arriba, abajo] = await Promise.all([lista.boundingBox(), guardar.boundingBox()]);
    expect(arriba!.y + arriba!.height).toBeLessThanOrEqual(abajo!.y);
  }).toPass({ timeout: 5000 });
  await guardar.click();
  await expect(page.getByRole("button", { name: /Clínica Patitas.*1 hoja/ })).toBeVisible();
});
