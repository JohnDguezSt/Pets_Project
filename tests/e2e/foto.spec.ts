import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { registrarMascota, sinViolaciones } from "./helpers/mascotas";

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

async function subir(page: Page, buffer: Buffer, nombre = "foto.jpg", mimeType = "image/jpeg") {
  const archivo = { name: nombre, mimeType, buffer };
  const campo = page.getByLabel("Elige una foto").filter({ visible: true });
  const otra = page.getByRole("button", { name: /Elegir otra foto/ });
  // Espera a que la pantalla cargue (con o sin foto) antes de decidir.
  await expect(campo.or(otra).first()).toBeVisible();
  if ((await campo.count()) > 0) {
    await campo.setInputFiles(archivo);
  } else {
    // Ya tiene foto: se elige desde la lista de acciones.
    const selector = page.waitForEvent("filechooser");
    await otra.click();
    await (await selector).setFiles(archivo);
  }
  await page.getByRole("button", { name: "Guardar foto" }).click();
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

test("agregar, cambiar y quitar la foto; la guardada no trae metadatos", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("foto"));
  const id = await registrar(page, "Luna");

  await page.goto(`/mis-mascotas/${id}`);
  // Sin fotos se ofrece agregar, no ajustar.
  await expect(page.getByRole("button", { name: "Agregar foto" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Ver en grande/ })).toHaveCount(0);
  await page.goto(`/mis-mascotas/${id}/foto`);
  await expect(page.getByRole("heading", { level: 1, name: "Foto de Luna" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Quitar foto" })).toHaveCount(0);
  await sinViolaciones(page);

  // Agregar.
  await subir(page, await fotoConGps("#c87828"));
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}\\?foto=[0-9a-f-]{36}&aviso=foto$`));
  await expect(page.getByRole("status")).toHaveText(/Foto guardada\./);
  const foto = page.getByRole("img", { name: "Foto de Luna" });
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

  // Cambiar: la nueva queda como principal y la anterior sigue en su galería.
  await page.goto(`/mis-mascotas/${id}/foto`);
  await expect(page.getByRole("img", { name: "Foto de Luna" })).toBeVisible();
  await subir(page, await fotoConGps("#2878c8"));
  await expect(page.getByRole("status")).toHaveText(/Foto guardada\./);
  const principal = page.getByRole("img", { name: "Foto de Luna", exact: true });
  const segunda = (await principal.getAttribute("src"))!;
  expect(segunda).not.toBe(primera);
  await expect(page.getByRole("region", { name: "Fotos de Luna" }).getByRole("img")).toHaveCount(2);
  expect((await page.request.get(primera)).ok()).toBe(true);

  // Quitar la principal: la anterior toma su lugar.
  const quitar = async () => {
    await page.goto(`/mis-mascotas/${id}/foto`);
    await page.getByRole("button", { name: "Quitar foto" }).click();
    await page.getByRole("dialog", { name: "¿Borrar esta foto?" }).getByRole("button", { name: "Borrar foto" }).click();
    await expect(page.getByRole("status")).toHaveText(/Quitaste la foto\./);
  };
  await quitar();
  await expect(principal).toHaveAttribute("src", primera);
  await expect.poll(async () => (await page.request.get(segunda)).ok()).toBe(false);

  // Quitar la última: vuelve a su inicial.
  await quitar();
  await expect(page.getByRole("img", { name: "Foto de Luna" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Agregar foto" })).toBeVisible();
  await expect.poll(async () => (await page.request.get(primera)).ok()).toBe(false);
});

test("paso 4 del alta: la foto se guarda y lleva a «¡Listo!»", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("foto-alta"));
  const id = await registrar(page, "Nube");
  await expect(page.getByRole("heading", { level: 1, name: "Foto de Nube" })).toBeVisible();
  await subir(page, await fotoConGps("#58a878"));
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}/listo$`));
  await page.getByRole("link", { name: "Ver mi mascota" }).click();
  await expect(page.getByRole("img", { name: "Foto de Nube" })).toBeVisible();
});

test("un archivo que no es foto se rechaza con un mensaje en el campo", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("foto-mala"));
  const id = await registrar(page, "Kira");
  await page.goto(`/mis-mascotas/${id}/foto`);

  await page.getByRole("button", { name: "Guardar foto" }).click();
  const campo = page.getByLabel("Elige una foto").filter({ visible: true });
  await expect(campo).toBeFocused();
  await expect(campo).toHaveAccessibleDescription(/Elige una foto para guardar\./);

  await subir(page, Buffer.from("esto no es una imagen"), "falsa.png", "image/png");
  await expect(campo).toHaveAccessibleDescription(/no es una foto que podamos usar/);
  await sinViolaciones(page);
});

test("otra cuenta no ve, no cambia y no obtiene la foto", async ({ browser }) => {
  const contextoA = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const a = await contextoA.newPage();
  await crearCuentaConfirmada(a, correoDePrueba("foto-a"));
  const id = await registrar(a, "Privada");
  await a.goto(`/mis-mascotas/${id}/foto`);
  await subir(a, await fotoConGps("#888888"));
  await expect(a.getByRole("status")).toHaveText(/Foto guardada\./);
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

  await page
    .getByLabel("Elige una foto")
    .filter({ visible: true })
    .setInputFiles({ name: "mitades.jpg", mimeType: "image/jpeg", buffer: await fotoMitades() });
  const marco = page.getByRole("group", { name: "Encuadre de la foto" });
  await expect(marco).toBeVisible();
  await expect(page.getByText("Paso 5 de 5 · Encuadra a Michi")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Así se verá" })).toBeVisible();
  await expect(marco).toHaveAccessibleDescription(/flechas para mover/);
  await sinViolaciones(page);

  // Girar dos veces (180°): la mitad roja pasa a la derecha; con el teclado se lleva el encuadre allí.
  await page.getByRole("button", { name: "Girar" }).click();
  await page.getByRole("button", { name: "Girar" }).click();
  await marco.focus();
  for (let i = 0; i < 10; i++) await marco.press("Shift+ArrowLeft");

  const zoom = page.getByRole("slider", { name: "Acercar" });
  await expect(zoom).toHaveValue("1");
  await expect(page.getByRole("button", { name: "Alejar" })).toBeDisabled();
  await page.getByRole("button", { name: "Acercar más" }).click();
  await expect(zoom).not.toHaveValue("1");

  await page.getByRole("button", { name: "Guardar foto" }).click();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}/listo$`));
  await page.getByRole("link", { name: "Ver mi mascota" }).click();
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
  await page.goto(`/mis-mascotas/${id}/foto`);

  await page.getByLabel("Elige una foto").filter({ visible: true }).setInputFiles({
    name: "mitades.jpg",
    mimeType: "image/jpeg",
    buffer: await fotoMitades(),
  });
  const zoom = page.getByRole("slider", { name: "Acercar" });
  await zoom.fill("3");
  await expect(zoom).toHaveAttribute("aria-valuetext", "3.0×");
  await page.getByRole("button", { name: "Restablecer" }).click();
  await expect(zoom).toHaveValue("1");

  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Elegir otra" }).click();
  await (await chooser).setFiles({ name: "otra.jpg", mimeType: "image/jpeg", buffer: await fotoConGps("#58a878") });
  await expect(page.getByRole("group", { name: "Encuadre de la foto" })).toBeVisible();
  await page.getByRole("button", { name: "Guardar foto" }).click();
  await expect(page.getByRole("status")).toHaveText(/Foto guardada\./);
});

test("la foto ya guardada se puede volver a encuadrar", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("foto-reencuadre"));
  const id = await registrar(page, "Canela");
  await page.goto(`/mis-mascotas/${id}/foto`);
  await expect(page.getByRole("button", { name: /Reencuadrar/ })).toHaveCount(0);
  await subir(page, await fotoMitades(), "mitades.jpg");
  await expect(page.getByRole("status")).toHaveText(/Foto guardada\./);
  const primera = (await page.getByRole("img", { name: "Foto de Canela" }).getAttribute("src"))!;

  // Se abre la original completa (no la grande recortada), directo en el editor.
  const pedido = page.waitForRequest(/\/original\.webp/);
  await page.getByRole("button", { name: "Ver en grande: Foto de Canela" }).click();
  await page.getByRole("dialog", { name: "Fotos de Canela" }).getByRole("button", { name: "Opciones" }).click();
  await page.getByRole("link", { name: "Ajustar encuadre" }).click();
  await pedido;
  const marco = page.getByRole("group", { name: "Encuadre de la foto" });
  await expect(marco).toBeVisible();
  await expect(page.getByRole("button", { name: "Quitar foto" })).toHaveCount(0);
  await page.getByRole("slider", { name: "Acercar" }).fill("2");
  await page.getByRole("button", { name: "Guardar foto" }).click();
  await expect(page.getByRole("status")).toHaveText(/Foto guardada\./);
  const segunda = (await page.getByRole("img", { name: "Foto de Canela" }).getAttribute("src"))!;
  expect(segunda).not.toBe(primera);
  // La reencuadrada reemplaza a la anterior: no quedan dos.
  await expect(page.getByRole("region", { name: "Fotos de Canela" })).toHaveCount(0);
  await expect.poll(async () => (await page.request.get(primera)).ok()).toBe(false);
  await imagenSinMetadatos(page, segunda);
});

test("desde el perfil: elegir la foto abre el editor y vuelve a la galería con «Nueva»", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("agregar"));
  const id = await registrar(page, "Luna");
  const elegir = async (boton: ReturnType<Page["getByRole"]>, color: string) => {
    const selector = page.waitForEvent("filechooser");
    await boton.click();
    await (await selector).setFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer: await fotoConGps(color) });
    // Directo al editor, sin volver a pedir la foto.
    await expect(page.getByRole("heading", { level: 1, name: "Otra foto de Luna" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Encuadre de la foto" })).toBeVisible();
    await page.getByRole("button", { name: "Guardar foto" }).click();
    await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}\\?vista=fotos&foto=[0-9a-f-]{36}&aviso=foto$`));
  };

  // Junto al nombre, desde cualquier pestaña.
  await page.goto(`/mis-mascotas/${id}`);
  await elegir(page.getByRole("button", { name: "Agregar foto" }), "#c87828");
  await expect(page.getByText("1 foto", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Foto de Luna", exact: true })).toBeVisible();

  // En el teléfono: el icono sobre la foto y el botón de la pestaña.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("button", { name: "Agregar foto" })).toHaveCount(2);
  await elegir(page.getByRole("button", { name: "Agregar foto" }).last(), "#2878c8");
  await expect(page.getByText("2 fotos", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Nueva\. Ver foto/ })).toHaveCount(1);
  await sinViolaciones(page);

  // Otra vez desde Resumen: también regresa a la galería.
  await page.getByRole("tab", { name: "Resumen" }).click();
  await elegir(page.getByRole("button", { name: "Agregar foto" }).first(), "#58a878");
  await expect(page.getByText("3 fotos", { exact: true })).toBeVisible();
});
