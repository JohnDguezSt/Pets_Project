import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";

/*
 * Foto del animal contra Supabase LOCAL (con Storage). Crean cuentas con
 * correo, así que corren solo en el proyecto de escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function sinViolaciones(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    const results = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
    expect(results.violations, `${colorScheme}: ${JSON.stringify(results.violations, null, 2)}`).toEqual([]);
  }
  await page.emulateMedia({ colorScheme: "light" });
}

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

async function registrar(page: Page, nombre: string): Promise<string> {
  await page.goto("/mis-mascotas/nueva");
  await page.getByLabel("Nombre").filter({ visible: true }).fill(nombre);
  await page.getByRole("radio", { name: "Gato" }).check();
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page).toHaveURL(/registrado=/);
  return new URL(page.url()).searchParams.get("registrado")!;
}

async function subir(page: Page, buffer: Buffer, nombre = "foto.jpg", mimeType = "image/jpeg") {
  await page
    .getByLabel("Elige una foto")
    .filter({ visible: true })
    .setInputFiles({ name: nombre, mimeType, buffer });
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
  await page.getByRole("link", { name: "Agregar foto" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Foto de Luna" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Quitar foto" })).toHaveCount(0);
  await sinViolaciones(page);

  // Agregar.
  await subir(page, await fotoConGps("#c87828"));
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}\\?aviso=foto$`));
  await expect(page.getByRole("status")).toHaveText(/Foto guardada\./);
  const foto = page.getByRole("img", { name: "Foto de Luna" });
  await expect(foto).toBeVisible();
  const primera = (await foto.getAttribute("src"))!;
  expect(primera).toContain("/storage/v1/object/sign/animal-photos/");
  await imagenSinMetadatos(page, primera);
  await sinViolaciones(page);

  // Miniatura en la lista.
  await page.goto("/mis-mascotas");
  const miniatura = page.getByRole("list", { name: "Tus animales" }).locator("img");
  await expect(miniatura).toHaveCount(1);
  await expect(miniatura).toHaveAttribute("alt", "");
  await imagenSinMetadatos(page, (await miniatura.getAttribute("src"))!);

  // Cambiar: la anterior se borra del almacenamiento.
  await page.goto(`/mis-mascotas/${id}/foto`);
  await expect(page.getByRole("img", { name: "Foto de Luna" })).toBeVisible();
  await subir(page, await fotoConGps("#2878c8"));
  await expect(page.getByRole("status")).toHaveText(/Foto guardada\./);
  const segunda = (await page.getByRole("img", { name: "Foto de Luna" }).getAttribute("src"))!;
  expect(segunda).not.toBe(primera);
  await expect.poll(async () => (await page.request.get(primera)).ok()).toBe(false);

  // Quitar.
  await page.getByRole("link", { name: "Cambiar foto" }).click();
  await page.getByRole("button", { name: "Quitar foto" }).click();
  await expect(page.getByRole("status")).toHaveText(/Quitaste la foto\./);
  await expect(page.getByRole("img", { name: "Foto de Luna" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Agregar foto" })).toBeVisible();
  await expect.poll(async () => (await page.request.get(segunda)).ok()).toBe(false);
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
  const ruta = decodeURIComponent(new URL(src).pathname.split("/animal-photos/")[1]!);

  const contextoB = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const b = await contextoB.newPage();
  const correoB = correoDePrueba("foto-b");
  await crearCuentaConfirmada(b, correoB);
  await b.goto(`/mis-mascotas/${id}/foto`);
  await expect(b.getByRole("heading", { level: 1, name: "No encontramos este animal" })).toBeVisible();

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
