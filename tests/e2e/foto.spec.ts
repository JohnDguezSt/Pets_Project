import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { omitir, registrarMascota, seguir, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/*
 * Foto del animal contra Supabase LOCAL (con Storage). Crean cuentas con
 * correo, así que corren solo en el proyecto de escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

/** JPEG grande con ubicación GPS, cámara y fecha. */
async function fotoConGps(color: string) {
  return sharp({ create: { width: 3000, height: 2000, channels: 3, background: color } })
    .jpeg()
    .withExif({
      IFD0: { Make: "CamaraPrueba", Model: "Modelo X", DateTime: "2025:06:01 10:00:00" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "23/1 13/1 0/1", GPSLongitudeRef: "W", GPSLongitude: "106/1 25/1 0/1" },
    })
    .toBuffer();
}

const registrar = (page: Page, nombre: string) => registrarMascota(page, { nombre, especie: "Gato" });

const ventana = (page: Page) => page.getByRole("dialog", { name: "Encuadrar foto" });
const aviso = (page: Page) => page.locator("[aria-live]").filter({ hasText: "Foto guardada" });

/** Toca un botón de «Agregar foto» y elige el archivo: se abre la ventana de encuadre. */
async function elegirArchivo(page: Page, buffer: Buffer, boton = page.getByRole("button", { name: "Agregar foto" }).first()) {
  const selector = page.waitForEvent("filechooser");
  await boton.click();
  await (await selector).setFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer });
  await expect(ventana(page).getByRole("group", { name: "Encuadre de la foto" })).toBeVisible();
}

/** Desde el perfil: elegir, usar el encuadre centrado y esperar el aviso. */
async function subir(page: Page, id: string, buffer: Buffer) {
  await page.goto(`/mis-mascotas/${id}`);
  await page.waitForLoadState("networkidle");
  await elegirArchivo(page, buffer);
  await ventana(page).getByRole("button", { name: "Usar foto" }).click();
  await expect(ventana(page)).toBeHidden();
  await expect(aviso(page)).toBeVisible();
}

/** Descarga la imagen que muestra la página y comprueba que no lleva metadatos. */
async function imagenSinMetadatos(page: Page, src: string) {
  const respuesta = await page.request.get(src);
  expect(respuesta.ok()).toBe(true);
  const bytes = await respuesta.body();
  const meta = await sharp(bytes).metadata();
  expect(meta.format).toBe("webp");
  expect(meta.exif).toBeUndefined();
  expect(meta.xmp).toBeUndefined();
  expect(bytes.toString("latin1")).not.toContain("CamaraPrueba");
}

test("agregar, sumar y eliminar fotos; la guardada no trae metadatos", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("foto"));
  const id = await registrar(page, "Luna");

  await page.goto(`/mis-mascotas/${id}`);
  await expect(page.getByRole("button", { name: "Agregar foto" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Ver en grande/ })).toHaveCount(0);

  await subir(page, id, await fotoConGps("#c87828"));
  const foto = page.getByRole("img", { name: "Foto de Luna", exact: true });
  await expect(foto).toBeVisible();
  const primera = (await foto.getAttribute("src"))!;
  expect(primera).toMatch(/^\/fotos\/[0-9a-f-]{36}\/[0-9a-f-]{36}\/grande\.webp$/);
  await imagenSinMetadatos(page, primera);
  await sinViolaciones(page);

  // Miniatura en la lista.
  await page.goto("/mis-mascotas");
  const miniatura = page.getByRole("list", { name: "Tus animales" }).locator("img");
  await expect(miniatura).toHaveCount(1);
  await expect(miniatura).toHaveAttribute("alt", "");
  await imagenSinMetadatos(page, (await miniatura.getAttribute("src"))!);

  // Otra: entra a la galería y la principal no cambia.
  await subir(page, id, await fotoConGps("#2878c8"));
  await expect(foto).toHaveAttribute("src", primera);

  // Eliminar la principal desde la foto en grande: la otra toma su lugar.
  const eliminar = async () => {
    await page.goto(`/mis-mascotas/${id}`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /^Ver en grande/ }).first().click();
    const visor = page.getByRole("dialog", { name: "Fotos de Luna" });
    await visor.getByRole("button", { name: "Opciones" }).click();
    await page.getByRole("button", { name: "Eliminar", exact: true }).click();
    await page.getByRole("button", { name: "Sí, eliminar" }).click();
  };
  await eliminar();
  await expect.poll(async () => (await page.request.get(primera)).ok()).toBe(false);
  await page.goto(`/mis-mascotas/${id}`);
  await expect(foto).toBeVisible();
  const segunda = (await foto.getAttribute("src"))!;
  expect(segunda).not.toBe(primera);

  // Sin la última, vuelve a pedir una.
  await eliminar();
  await expect.poll(async () => (await page.request.get(segunda)).ok()).toBe(false);
  await page.goto(`/mis-mascotas/${id}`);
  await expect(page.getByRole("button", { name: "Agregar foto" }).first()).toBeVisible();
  await expect(foto).toHaveCount(0);
});

test("último paso del alta: la foto se encuadra ahí mismo y todo se guarda junto", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("foto-alta"));
  await page.setViewportSize(TELEFONO);
  await page.goto("/mis-mascotas/nueva");
  await page.getByLabel("Nombre").filter({ visible: true }).fill("Nube");
  await page.getByRole("radio", { name: "Gato", exact: true }).check();
  await seguir(page, 2);
  await omitir(page, 3);
  await seguir(page, 4);
  await omitir(page, 5);
  await sinViolaciones(page);
  await page.getByTestId("form-photo").setInputFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer: await fotoConGps("#58a878") });
  await expect(ventana(page).getByRole("group", { name: "Encuadre de la foto" })).toBeVisible();
  await sinViolaciones(page);
  await ventana(page).getByRole("button", { name: "Usar foto" }).click();
  await expect(ventana(page)).toBeHidden();
  await page.getByRole("button", { name: "Terminar" }).click();
  await expect(page).toHaveURL(/\/listo\?aviso=alta$/);
  await expect(page.getByRole("img", { name: "Foto de Nube" })).toBeVisible();
  await page.getByRole("link", { name: "Ver su perfil" }).click();
  await expect(page.getByRole("img", { name: "Foto de Nube" })).toBeVisible();
});

test("un archivo que no es foto se rechaza con un mensaje", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("foto-mala"));
  const id = await registrar(page, "Kira");
  await page.goto(`/mis-mascotas/${id}/editar`);
  await page.waitForLoadState("networkidle");
  await page.getByTestId("form-photo").setInputFiles({ name: "falsa.png", mimeType: "image/png", buffer: Buffer.from("esto no es una imagen") });
  await expect(page.getByText(/No pudimos abrir esa foto|no es una foto que podamos usar/).filter({ visible: true }).first()).toBeVisible();
  await expect(ventana(page)).toBeHidden();
  await sinViolaciones(page);
});

test("otra cuenta no ve, no cambia y no obtiene la foto", async ({ browser }) => {
  const contextoA = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const a = await contextoA.newPage();
  await crearCuentaConfirmada(a, correoDePrueba("foto-a"));
  const id = await registrar(a, "Privada");
  await subir(a, id, await fotoConGps("#888888"));
  const src = (await a.getByRole("img", { name: "Foto de Privada" }).getAttribute("src"))!;
  // /fotos/<animal>/<foto>/grande.webp → <animal>/<foto>/grande.webp en el bucket.
  const ruta = src.replace(/^\/fotos\//, "");

  const contextoB = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const b = await contextoB.newPage();
  const correoB = correoDePrueba("foto-b");
  await crearCuentaConfirmada(b, correoB);
  await b.goto(`/mis-mascotas/${id}/foto`);
  await expect(b.getByRole("heading", { level: 1, name: "No encontramos este animal" })).toBeVisible();

  // La dirección de la foto en la app no le sirve a B.
  expect((await b.request.get(src)).status()).toBe(404);

  // Directo contra la API con la sesión de B: ni enlace firmado, ni descarga, ni borrado, ni subida.
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  expect((await supabase.auth.signInWithPassword({ email: correoB, password: CONTRASENA })).error).toBeNull();
  const bucket = supabase.storage.from("animal-photos");
  expect((await bucket.createSignedUrl(ruta, 60)).data).toBeNull();
  expect((await bucket.download(ruta)).data).toBeNull();
  const borrado = await bucket.remove([ruta]);
  expect(borrado.data ?? []).toEqual([]);
  const intruso = await bucket.upload(`${id}/00000000-0000-4000-8000-000000000000/grande.webp`, Buffer.from("x"), {
    contentType: "image/webp",
  });
  expect(intruso.error).not.toBeNull();
  const { data } = await supabase.from("animals").update({ photo_path: null }).eq("id", id).select("id");
  expect(data).toEqual([]);

  // Para A todo sigue igual.
  expect((await a.request.get(src)).ok()).toBe(true);

  await contextoA.close();
  await contextoB.close();
});

/** Foto apaisada: mitad izquierda roja y mitad derecha azul. */
async function fotoMitades() {
  const roja = await sharp({ create: { width: 1500, height: 1500, channels: 3, background: "#ff0000" } }).png().toBuffer();
  return sharp({ create: { width: 3000, height: 1500, channels: 3, background: "#0000ff" } })
    .composite([{ input: roja, left: 0, top: 0 }])
    .jpeg()
    .toBuffer();
}

test("el editor encuadra la foto: se guarda cuadrada con el recorte elegido", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("foto-editor"));
  const id = await registrar(page, "Michi");

  await page.goto(`/mis-mascotas/${id}`);
  await page.waitForLoadState("networkidle");
  await elegirArchivo(page, await fotoMitades());
  const marco = page.getByRole("group", { name: "Encuadre de la foto" });
  await expect(marco).toBeVisible();
  await expect(page.getByRole("heading", { name: "Así se verá" })).toBeVisible();
  await expect(marco).toHaveAccessibleDescription(/flechas para mover/);
  await sinViolaciones(page);

  // Girar dos veces (180°): la mitad roja pasa a la derecha; con el teclado se lleva el encuadre allí.
  const girar = page.getByRole("button", { name: "Girar" });
  await girar.click();
  await girar.click();
  // Al terminar de girar el encuadre vuelve al centro: lo que se mueva antes se pierde.
  await expect(girar).toBeEnabled();
  await marco.focus();
  for (let i = 0; i < 10; i++) await marco.press("Shift+ArrowLeft");

  const zoom = page.getByRole("slider", { name: "Acercar" });
  await expect(zoom).toHaveValue("1");
  await expect(page.getByRole("button", { name: "Alejar" })).toBeDisabled();
  await page.getByRole("button", { name: "Acercar más" }).click();
  await expect(zoom).not.toHaveValue("1");

  await page.getByRole("button", { name: "Usar foto" }).click();
  await expect(aviso(page)).toBeVisible();
  const src = (await page.getByRole("img", { name: "Foto de Michi" }).getAttribute("src"))!;
  await imagenSinMetadatos(page, src);

  const bytes = await (await page.request.get(src)).body();
  const meta = await sharp(bytes).metadata();
  expect(meta.width).toBe(meta.height);
  const { channels } = await sharp(bytes).stats();
  expect(channels[0]!.mean).toBeGreaterThan(200);
  expect(channels[2]!.mean).toBeLessThan(60);
});

test("restablecer vuelve al encuadre centrado y «Elegir otra» cambia la foto", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("foto-editor-2"));
  const id = await registrar(page, "Bolita");
  await page.goto(`/mis-mascotas/${id}`);
  await page.waitForLoadState("networkidle");
  await elegirArchivo(page, await fotoMitades());
  const zoom = page.getByRole("slider", { name: "Acercar" });
  await zoom.fill("3");
  await expect(zoom).toHaveAttribute("aria-valuetext", "3.0×");
  await page.getByRole("button", { name: "Restablecer" }).click();
  await expect(zoom).toHaveValue("1");

  await elegirArchivo(page, await fotoConGps("#58a878"), page.getByRole("button", { name: "Elegir otra" }));
  await page.getByRole("button", { name: "Usar foto" }).click();
  await expect(aviso(page)).toBeVisible();
});

test("la foto ya guardada se puede volver a encuadrar, sin salir de la foto en grande", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("foto-reencuadre"));
  const id = await registrar(page, "Canela");
  await subir(page, id, await fotoMitades());
  const foto = page.getByRole("img", { name: "Foto de Canela", exact: true });
  const primera = (await foto.first().getAttribute("src"))!;

  // Se abre la original completa (no la grande recortada), directo en el encuadre.
  await page.goto(`/mis-mascotas/${id}`);
  await page.waitForLoadState("networkidle");
  const pedido = page.waitForRequest(/\/original\.webp/);
  await page.getByRole("button", { name: "Ver en grande: Foto de Canela" }).click();
  await page.getByRole("dialog", { name: "Fotos de Canela" }).getByRole("button", { name: "Opciones" }).click();
  await page.getByRole("button", { name: "Ajustar encuadre" }).click();
  await pedido;
  await expect(ventana(page).getByRole("group", { name: "Encuadre de la foto" })).toBeVisible();
  await sinViolaciones(page);
  await page.getByRole("slider", { name: "Acercar" }).fill("2");
  await page.getByRole("button", { name: "Usar foto" }).click();
  await expect(ventana(page)).toBeHidden();
  // La reencuadrada reemplaza a la anterior: no quedan dos.
  await expect.poll(async () => (await page.request.get(primera)).ok()).toBe(false);
  await page.goto(`/mis-mascotas/${id}`);
  const segunda = (await foto.first().getAttribute("src"))!;
  expect(segunda).not.toBe(primera);
  await imagenSinMetadatos(page, segunda);
  await page.goto(`/mis-mascotas/${id}?vista=fotos`);
  await expect(page.getByText("1 foto", { exact: true })).toBeVisible();
});

test("agregar desde el perfil lleva a la galería con «Nueva»; el enlace de antes también", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("agregar"));
  const id = await registrar(page, "Luna");
  const agregar = async (boton: ReturnType<Page["getByRole"]>, color: string) => {
    await elegirArchivo(page, await fotoConGps(color), boton);
    await page.getByRole("button", { name: "Usar foto" }).click();
    await expect(ventana(page)).toBeHidden();
  };

  // Junto al nombre, desde cualquier pestaña.
  await page.goto(`/mis-mascotas/${id}/foto`);
  await expect(page).toHaveURL(new RegExp(`${id}\\?vista=fotos$`));
  await page.goto(`/mis-mascotas/${id}`);
  await page.waitForLoadState("networkidle");
  await agregar(page.getByRole("button", { name: "Agregar foto" }).first(), "#c87828");
  await expect(page.getByRole("img", { name: "Foto de Luna", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Fotos" }).click();
  await expect(page.getByText("1 foto", { exact: true })).toBeVisible();

  // En el teléfono: el botón de la pestaña.
  await page.setViewportSize({ width: 390, height: 844 });
  await agregar(page.getByRole("button", { name: "Agregar foto" }).last(), "#2878c8");
  await expect(page.getByText("2 fotos", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Nueva\. Ver foto/ })).toHaveCount(1);
  await sinViolaciones(page);
});
