import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { elegirFecha, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Celebración, galería y carrusel contra Supabase LOCAL. Crean cuentas con
 * correo, así que corren solo en el proyecto de escritorio; el tamaño de
 * teléfono se fija en cada prueba que lo necesita.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});
// Igual que la zona por defecto de una cuenta nueva.
test.use({ timezoneId: "America/Mexico_City" });

/** Hoy (AAAA-MM-DD) en la zona de la cuenta, con años y días de diferencia. */
function fecha({ anios = 0, dias = 0 } = {}) {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());
  const [y, m, d] = hoy.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y + anios, m - 1, d + dias)).toISOString().slice(0, 10);
}

const foto = (color: string) =>
  sharp({ create: { width: 900, height: 900, channels: 3, background: color } }).jpeg().toBuffer();

const registrar = (page: Page, nombre: string, especie: string, nacimiento?: string) =>
  registrarMascota(page, {
    nombre,
    especie,
    nacimiento: nacimiento
      ? async (p) => {
          await p.getByRole("radio", { name: "La fecha exacta" }).check();
          await elegirFecha(p, "Fecha de nacimiento", nacimiento);
        }
      : undefined,
  });

const elegirFoto = async (page: Page, color: string) =>
  page.getByTestId("celebration-files").setInputFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer: await foto(color) });

const carrusel = (page: Page, nombre: string) => page.getByRole("region", { name: `Fotos de ${nombre}` });

test("cumpleaños: se abre sola una vez, guarda la foto y queda en su galería", async ({ page }) => {
  // Sin confeti ni destellos: la revisión de accesibilidad espera a que acaben las animaciones.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await crearCuentaConfirmada(page, correoDePrueba("festejo"));
  const id = await registrar(page, "Max", "Perro", fecha({ anios: -3 }));

  await page.goto("/");
  const fiesta = page.getByRole("dialog", { name: "¡Max cumple 3 años!" });
  await expect(fiesta).toBeVisible();
  await expect(fiesta.getByRole("heading", { name: "¡Max cumple 3 años!" })).toBeFocused();
  await sinViolaciones(page);
  await fiesta.getByRole("button", { name: "Ahora no" }).click();
  await expect(fiesta).toBeHidden();

  // Ya no se abre sola, pero la tarjeta de Inicio la vuelve a mostrar.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Hoy Max cumple 3 años" })).toBeVisible();
  await expect(page.getByText("Cumple hoy")).toBeVisible();
  await page.waitForTimeout(700);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await sinViolaciones(page);

  await page.getByRole("button", { name: "Celebrar a Max" }).click();
  await elegirFoto(page, "#c87828");
  const guardar = page.getByRole("dialog", { name: "¿Guardamos esta?" });
  await expect(guardar.getByRole("img", { name: "Foto nueva de Max" })).toBeVisible();
  await sinViolaciones(page);
  await guardar.getByRole("button", { name: "Repetir" }).click();
  await expect(page.getByRole("dialog", { name: "¡Max cumple 3 años!" })).toBeVisible();
  await elegirFoto(page, "#2878c8");
  await page.getByRole("button", { name: "Guardar en su galería" }).click();
  const listo = page.getByRole("dialog", { name: "Ya es parte de su historia" });
  await expect(listo).toBeVisible();
  await expect(listo.getByText("Guardada: 3 años")).toBeVisible();
  await sinViolaciones(page);

  await listo.getByRole("link", { name: "Ver su galería" }).click();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}\\?vista=fotos&foto=`));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Sus cumpleaños" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Nueva. 3 años: 1 foto" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Agregar foto de 2 años" })).toBeVisible();
  // Sin otra foto, la primera es la principal y no hay carrusel.
  await expect(page.getByRole("img", { name: "Foto de Max" })).toBeVisible();
  await expect(carrusel(page, "Max")).toHaveCount(0);
  await sinViolaciones(page);

  // Con foto guardada, Inicio ya no la pide.
  await page.goto("/");
  await expect(page.getByText("Cumple hoy")).toBeVisible();
  await expect(page.getByRole("button", { name: "Celebrar a Max" })).toHaveCount(0);
});

test("carrusel: ver otra foto no cambia la principal; «Usar como principal» sí", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("carrusel"));
  const id = await registrar(page, "Kira", "Gato", fecha({ anios: -2, dias: -60 }));
  const subir = async (ruta: string, color: string) => {
    await page.goto(`/mis-mascotas/${id}/foto${ruta}`);
    await page
      .getByLabel("Elige una foto")
      .filter({ visible: true })
      .setInputFiles({ name: "f.jpg", mimeType: "image/jpeg", buffer: await foto(color) });
    await page.getByRole("button", { name: "Guardar foto" }).click();
    await expect(page.getByRole("status")).toHaveText(/Foto guardada\./);
  };
  await subir("?nueva=1", "#c87828");
  await page.goto(`/mis-mascotas/${id}?vista=fotos`);
  await page.getByRole("button", { name: "Festejos" }).click();
  await page.getByRole("button", { name: "Agregar foto de 2 años" }).click();
  const selector = page.waitForEvent("filechooser");
  await page.getByRole("dialog", { name: "2 años" }).getByRole("button", { name: "Subir una foto nueva" }).click();
  await (await selector).setFiles({ name: "f.jpg", mimeType: "image/jpeg", buffer: await foto("#c87828") });
  await expect(page.getByRole("heading", { level: 1, name: "Kira a los 2 años" })).toBeVisible();
  await subir("?festejo=birthday-2", "#2878c8");
  await subir("?festejo=month-3", "#58a878");

  await page.goto(`/mis-mascotas/${id}?vista=fotos`);
  const pista = carrusel(page, "Kira");
  const pie = page.locator('[aria-live="polite"]').filter({ hasText: /Foto \d de 3/, visible: true });
  await expect(pie).toContainText("Foto 1 de 3");
  await expect(page.getByText("Principal", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Nueva. Ver foto: 3 meses" })).toBeVisible();
  await sinViolaciones(page);

  // La flecha mueve el carrusel; la foto abre la foto en grande y, al cerrar, el carrusel se queda en ella.
  await page.getByRole("button", { name: "Foto siguiente" }).click();
  await expect(pie).toContainText("Foto 2 de 3");
  await page.getByRole("button", { name: "Festejos" }).click();
  await page.getByRole("button", { name: "2 años: 1 foto" }).click();
  await page.getByRole("dialog", { name: "2 años" }).getByRole("button", { name: /^Foto del/ }).click();
  await page.getByRole("button", { name: "Ver en grande", exact: true }).click();
  const visor = page.getByRole("dialog", { name: "Fotos de Kira" });
  await expect(visor.getByText(/2 años.*Foto 2 de 3$/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(visor).toBeHidden();
  await expect(pie).toContainText("2 años");
  const original = await page.getByRole("img", { name: "Foto de Kira", exact: true }).getAttribute("src");
  const elegida = await pista.getByRole("img", { name: "Kira, 2 años" }).getAttribute("src");

  await page.getByRole("button", { name: "Usar como principal" }).filter({ visible: true }).click();
  await expect(page.getByText("Principal", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(pie).toContainText("2 años");
  expect(await page.getByRole("img", { name: "Foto de Kira", exact: true }).getAttribute("src")).toBe(elegida);
  await expect(page.getByRole("button", { name: "Usar como principal" }).filter({ visible: true })).toHaveCount(0);
  await expect
    .poll(async () => {
      await page.goto("/mis-mascotas");
      return page.getByRole("list", { name: "Tus animales" }).locator("img").getAttribute("src");
    })
    .toBe(elegida!.replace("grande", "miniatura"));

  // Borrar la que se ve (no la principal), con confirmación.
  await page.goto(`/mis-mascotas/${id}?foto=${original!.split("/")[3]}`);
  await pista.getByRole("button", { name: "Ver en grande: Kira, foto del", exact: false }).first().click();
  await visor.getByRole("button", { name: "Opciones" }).click();
  await page.getByRole("dialog", { name: "Opciones de la foto" }).getByRole("button", { name: "Eliminar" }).click();
  await page.getByRole("button", { name: "Sí, eliminar" }).click();
  await expect(visor.getByText(/Foto 2 de 2$/)).toBeVisible();
  await visor.getByRole("button", { name: "Cerrar" }).click();
  await expect(carrusel(page, "Kira").getByRole("img")).toHaveCount(2);
  expect(await page.getByRole("img", { name: "Foto de Kira", exact: true }).getAttribute("src")).toBe(elegida);
  await expect.poll(async () => (await page.request.get(original!)).ok()).toBe(false);
});

test("foto en grande: recorrer, principal, encuadre que conserva su festejo y eliminar", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await crearCuentaConfirmada(page, correoDePrueba("visor"));
  const id = await registrar(page, "Lola", "Perro", fecha({ anios: -2, dias: -60 }));
  for (const [ruta, color] of [["?nueva=1", "#c87828"], ["?festejo=birthday-2", "#2878c8"], ["?festejo=month-3", "#58a878"]] as const) {
    await page.goto(`/mis-mascotas/${id}/foto${ruta}`);
    await page
      .getByLabel("Elige una foto")
      .filter({ visible: true })
      .setInputFiles({ name: "f.jpg", mimeType: "image/jpeg", buffer: await foto(color) });
    await page.getByRole("button", { name: "Guardar foto" }).click();
    await expect(page.getByRole("status")).toHaveText(/Foto guardada\./);
  }

  const visor = page.getByRole("dialog", { name: "Fotos de Lola" });
  const opciones = page.getByRole("dialog", { name: "Opciones de la foto" });
  const verOpciones = () => visor.getByRole("button", { name: "Opciones" }).click();
  // La que se ve: las vecinas también están en la pista.
  const grande = visor.locator("div:not([aria-hidden]) > img[alt^='Lola']");
  await page.goto(`/mis-mascotas/${id}?vista=fotos`);
  await page.getByRole("button", { name: "Ver foto: 2 años" }).click();
  await expect(visor.getByText(/2 años.*Foto 2 de 3$/)).toBeVisible();
  // Completa, no el recorte cuadrado.
  await expect(grande).toHaveAttribute("src", /\/original\.webp$/);
  await sinViolaciones(page);

  // Flechas del teclado, y la tira de miniaturas, también en el teléfono.
  await page.keyboard.press("ArrowLeft");
  await expect(visor.getByText(/Foto 1 de 3$/)).toBeVisible();
  await verOpciones();
  await expect(opciones.getByText("Es la foto principal")).toBeVisible();
  await expect(opciones.getByRole("button", { name: "Usar como principal" })).toHaveCount(0);
  await sinViolaciones(page);
  await page.keyboard.press("Escape");
  await expect(opciones).toBeHidden();
  await expect(visor.getByRole("button", { name: "Opciones" })).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(visor.getByRole("button", { name: "Foto siguiente" })).toBeHidden();
  await visor.getByRole("button", { name: "Ver foto: 2 años" }).click();
  await expect(visor.getByText(/Foto 2 de 3$/)).toBeVisible();

  // Tocar la foto la deja sola; tocarla otra vez regresa los controles.
  await grande.click();
  await expect(visor.getByRole("button", { name: "Cerrar" })).toBeHidden();
  await expect(visor.getByRole("button", { name: "Ver foto: 2 años" })).toBeHidden();
  await grande.click();
  await expect(visor.getByRole("button", { name: "Cerrar" })).toBeVisible();
  await sinViolaciones(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  const antes = (await grande.getAttribute("src"))!;

  // Reencuadrar: directo al editor; vuelve a la galería con la foto en su mismo festejo y la misma principal.
  await verOpciones();
  await opciones.getByRole("link", { name: "Ajustar encuadre" }).click();
  await expect(page.getByRole("group", { name: "Encuadre de la foto" })).toBeVisible();
  await expect(visor).toHaveCount(0);
  await page.getByRole("slider", { name: "Acercar" }).fill("2");
  await page.getByRole("button", { name: "Guardar foto" }).click();
  await expect(page).toHaveURL(/vista=fotos&foto=[0-9a-f-]{36}&aviso=foto$/);
  await expect(visor).toHaveCount(0);
  await page.getByRole("button", { name: "Todas" }).click();
  await page.getByRole("button", { name: /Ver foto: 2 años/ }).click();
  await expect(visor.getByText(/ de 3$/)).toBeVisible();
  expect(await grande.getAttribute("src")).not.toBe(antes);

  // Principal, y eliminarla con confirmación (Escape solo cancela la pregunta).
  await verOpciones();
  await opciones.getByRole("button", { name: "Usar como principal" }).click();
  await expect(opciones.getByText("Es la foto principal")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await opciones.getByRole("button", { name: "Eliminar" }).click();
  const pregunta = page.getByRole("dialog", { name: "¿Eliminar esta foto?" });
  await expect(pregunta.getByRole("heading", { name: "¿Eliminar esta foto?" })).toBeFocused();
  await expect(pregunta.getByText(/la más reciente toma su lugar/)).toBeVisible();
  await sinViolaciones(page);
  await page.keyboard.press("Escape");
  await expect(pregunta).toBeHidden();
  await expect(visor).toBeVisible();
  const eliminar = async () => {
    await verOpciones();
    await opciones.getByRole("button", { name: "Eliminar" }).click();
    await pregunta.getByRole("button", { name: "Sí, eliminar" }).click();
  };
  const borrada = (await grande.getAttribute("src"))!;
  await eliminar();
  await expect(visor.getByText(/ de 2$/)).toBeVisible();
  await expect.poll(async () => (await page.request.get(borrada)).ok()).toBe(false);

  // Al eliminar la última se cierra y queda la invitación a agregar.
  await eliminar();
  await expect(visor.getByRole("button", { name: /^Ver foto/ })).toHaveCount(0);
  await expect(pregunta).toBeHidden();
  await eliminar();
  await expect(visor).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Agregar foto" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Ver en grande/ })).toHaveCount(0);
});

/** JPEG con el día en que se tomó en sus metadatos, como el de una cámara. */
const fotoDel = async (iso: string, color: string) =>
  sharp({ create: { width: 900, height: 900, channels: 3, background: color } })
    .withExif({ IFD2: { DateTimeOriginal: `${iso.replaceAll("-", ":")} 10:20:30` } })
    .jpeg()
    .toBuffer();

test("«Todas» por la fecha de cada foto, cambiarla, y varias fotos en un cumpleaños", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await crearCuentaConfirmada(page, correoDePrueba("fechas"));
  const id = await registrar(page, "Nina", "Gato", fecha({ anios: -2, dias: -60 }));
  await page.goto(`/mis-mascotas/${id}?vista=fotos`);
  await expect(page.getByRole("heading", { name: "Guarda aquí sus mejores momentos" })).toBeVisible();
  await sinViolaciones(page);
  const subir = async (buffer: Buffer) => {
    const selector = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Agregar foto" }).last().click();
    await (await selector).setFiles({ name: "f.jpg", mimeType: "image/jpeg", buffer });
    await expect(page.getByRole("group", { name: "Encuadre de la foto" })).toBeVisible();
    await page.getByRole("button", { name: "Guardar foto" }).click();
    await expect(page).toHaveURL(/vista=fotos&foto=[0-9a-f-]{36}&aviso=foto$/);
  };
  await subir(await fotoDel("2024-03-14", "#c87828"));
  await expect(page.getByRole("heading", { name: "2024", exact: true })).toBeVisible();
  await expect(page.getByText("14 mar", { exact: true })).toBeVisible();
  await subir(await foto("#2878c8"));
  // Una fecha futura (cámara mal puesta) no se toma en cuenta.
  await subir(await fotoDel("2090-01-01", "#58a878"));
  const este = fecha().slice(0, 4);
  await expect(page.getByRole("heading", { name: este, exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "2090" })).toHaveCount(0);
  await sinViolaciones(page);

  // La que traía fecha no avisa; las otras sí, y se corrige con el calendario.
  const visor = page.getByRole("dialog", { name: "Fotos de Nina" });
  await page.getByRole("button", { name: "Ver foto: 14 mar 2024" }).click();
  const opciones = page.getByRole("dialog", { name: "Opciones de la foto" });
  await expect(visor.getByText(/14 mar 2024/)).toBeVisible();
  await visor.getByRole("button", { name: "Opciones" }).click();
  await expect(opciones.getByText(/No traía fecha/)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Nueva\. Ver foto/ }).click();
  await visor.getByRole("button", { name: "Opciones" }).click();
  await expect(opciones.getByText(/No traía fecha/)).toBeVisible();
  await opciones.getByRole("button", { name: "Cambiar fecha" }).click();
  const cambio = page.getByRole("dialog", { name: "¿Cuándo la tomaste?" });
  await sinViolaciones(page);
  // Escape cierra solo el calendario.
  await cambio.getByLabel("Fecha de la foto").click();
  await page.keyboard.press("Escape");
  await expect(cambio).toBeVisible();
  await elegirFecha(page, "Fecha de la foto", "2025-05-20");
  await cambio.getByRole("button", { name: "Guardar fecha" }).click();
  await expect(cambio).toBeHidden();
  await expect(visor.getByText(/20 may 2025/)).toBeVisible();
  await visor.getByRole("button", { name: "Cerrar" }).click();
  await expect(page.getByRole("heading", { name: "2025", exact: true })).toBeVisible();

  // Fotos de otros días, en su primer cumpleaños: la primera es la portada.
  await page.getByRole("button", { name: "Festejos" }).click();
  await page.getByRole("button", { name: "Agregar foto de 1 año" }).first().click();
  const hoja = page.getByRole("dialog", { name: "1 año" });
  await sinViolaciones(page);
  await hoja.getByRole("button", { name: "Usar la foto del 14 mar 2024" }).click();
  await expect(hoja.getByText(/^1 de 10 fotos/)).toBeVisible();
  await hoja.getByRole("button", { name: "Usar la foto del 20 may 2025" }).click();
  await expect(hoja.getByText(/^2 de 10 fotos/)).toBeVisible();
  const portada = hoja.getByRole("listitem").filter({ hasText: "Portada" });
  await expect(portada).toContainText("14 mar 2024");

  // Otra portada.
  await hoja.getByRole("button", { name: "Foto del 20 may 2025" }).click();
  await sinViolaciones(page);
  await hoja.getByRole("button", { name: "Usar de portada" }).click();
  await expect(portada).toContainText("20 may 2025");

  // Del festejo a la foto en grande, y de regreso.
  await page.setViewportSize({ width: 390, height: 844 });
  await hoja.getByRole("button", { name: "Foto del 20 may 2025" }).click();
  await hoja.getByRole("button", { name: "Ver en grande" }).click();
  await expect(hoja).toBeHidden();
  await expect(visor.getByText(/^1 año· 20 may 2025Foto/)).toBeVisible();
  await visor.getByRole("button", { name: "Opciones" }).click();
  await opciones.getByRole("button", { name: "Fotos de 1 año" }).click();

  // Quitar: sale del festejo y se queda en «Todas».
  await hoja.getByRole("button", { name: "Foto del 20 may 2025" }).click();
  await hoja.getByRole("button", { name: "Quitar de 1 año" }).click();
  await expect(hoja.getByText(/^1 de 10 fotos/)).toBeVisible();
  await hoja.getByRole("button", { name: "Cerrar" }).click();
  await visor.getByRole("button", { name: "Cerrar" }).click();
  await expect(page.getByRole("button", { name: "1 año: 1 foto" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Todas" }).click();
  await expect(page.getByRole("button", { name: "Ver foto: 20 may 2025" })).toBeVisible();
  await expect(page.getByText("3 fotos", { exact: true })).toBeVisible();
});

test("varias fotos a la vez: revisar, avance, reintentar la que falla y lugares de un festejo", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await crearCuentaConfirmada(page, correoDePrueba("tanda"));
  const id = await registrar(page, "Olivia", "Perro", fecha({ anios: -2, dias: -60 }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/mis-mascotas/${id}?vista=fotos`);
  const archivos = async (n: number) =>
    Promise.all(
      Array.from({ length: n }, async (_, i) => ({
        name: `${i}.jpg`,
        mimeType: "image/jpeg",
        buffer: i === 0 ? await fotoDel("2024-03-14", "#c87828") : await foto(["#2878c8", "#58a878", "#a05090"][i % 3]!),
      })),
    );
  const hoja = (nombre: string | RegExp) => page.getByRole("dialog", { name: nombre });

  // 12: caben 10. Dejar una fuera permite marcar otra.
  const selector = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Agregar foto" }).last().click();
  await (await selector).setFiles(await archivos(12));
  await expect(hoja("10 fotos para guardar").getByText(/^Elegiste 12 y se guardan hasta 10/)).toBeVisible();
  const primera = page.getByRole("button", { name: "Foto 1, 14 mar 2024" });
  await expect(primera).toHaveAttribute("aria-pressed", "true");
  // Sin lugar, tocarla no hace nada (force: Playwright no toca lo marcado como no disponible).
  await page.getByRole("button", { name: "Foto 11, sin fecha" }).click({ force: true });
  await expect(hoja("10 fotos para guardar")).toBeVisible();
  await page.getByRole("button", { name: "Foto 2, sin fecha" }).click();
  await expect(hoja("9 fotos para guardar")).toBeVisible();
  await page.getByRole("button", { name: "Foto 11, sin fecha" }).click();
  await expect(hoja("10 fotos para guardar")).toBeVisible();
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Cerrar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Tres, y la segunda se queda sin conexión.
  let subidas = 0;
  await page.route(`**/mis-mascotas/${id}**`, async (route) => {
    if (route.request().method() === "POST" && ++subidas === 2) return route.abort();
    return route.continue();
  });
  await page.getByTestId("add-photo-tab").setInputFiles(await archivos(3));
  await page.getByRole("button", { name: "Guardar 3 fotos" }).click();
  await expect(hoja("2 fotos guardadas").getByRole("alert")).toHaveText(/^1 foto no se guardó\. Se cortó la conexión/);
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/vista=fotos&foto=[0-9a-f-]{36}&aviso=fotos$/);
  await expect(page.getByText("3 fotos", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Nueva\. Ver foto/ })).toHaveCount(3);
  await expect(page.getByRole("heading", { name: "2024", exact: true })).toBeVisible();

  // En un festejo cuentan los lugares que quedan.
  await page.getByRole("button", { name: "Festejos" }).click();
  await page.getByRole("button", { name: "Agregar foto de 2 años" }).click();
  await page.getByTestId("add-photo-sheet").setInputFiles(await archivos(2));
  await page.getByRole("button", { name: "Guardar 2 fotos" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Nueva. 2 años: 2 fotos" }).click();
  await page.getByTestId("add-photo-sheet").setInputFiles(await archivos(9));
  await expect(hoja("8 fotos para guardar").getByText(/^Elegiste 9 y en 2 años quedan 8 lugares/)).toBeVisible();
});

test("etiqueta de los botones de solo icono: cursor, teclado y mantener presionado", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("etiquetas"));
  const id = await registrar(page, "Tita", "Perro", fecha({ anios: -1, dias: -70 }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/mis-mascotas/${id}`);
  const etiqueta = page.getByTestId("tooltip");
  const agregar = page.getByRole("button", { name: "Agregar foto" }).first();
  // Se repite por si el cursor llega antes que el código de la página.
  await expect(async () => {
    await page.mouse.move(0, 0);
    await agregar.hover();
    await expect(etiqueta).toHaveText("Agregar foto", { timeout: 1000 });
  }).toPass();
  await expect(etiqueta).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(etiqueta).toBeHidden();
  await page.getByRole("main").getByRole("link", { name: "Mis mascotas" }).first().focus();
  await page.keyboard.press("Tab");
  await expect(etiqueta).toBeVisible();
  await expect(etiqueta).toHaveText(await page.evaluate(() => document.activeElement!.getAttribute("aria-label")!));

  // Mantener presionado la muestra y soltar no abre el selector de fotos.
  await page.keyboard.press("Escape");
  let abierto = false;
  page.on("filechooser", () => (abierto = true));
  const toque = { pointerType: "touch", bubbles: true };
  await agregar.dispatchEvent("pointerdown", toque);
  await expect(etiqueta).toHaveText("Agregar foto");
  await expect(etiqueta).toBeVisible();
  await agregar.dispatchEvent("pointerup", toque);
  await agregar.dispatchEvent("click");
  await expect(etiqueta).toBeHidden();
  expect(abierto).toBe(false);
  // Un botón con texto no la necesita.
  await page.getByRole("tab", { name: "Historial" }).hover();
  await page.waitForTimeout(600);
  await expect(etiqueta).toBeHidden();
});

test("sin nacimiento: la fecha de llegada da el aniversario en casa", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("aniversario"));
  const id = await registrar(page, "Coral", "Pez");
  await page.goto(`/mis-mascotas/${id}?vista=fotos`);
  await page.getByRole("button", { name: "Festejos" }).click();
  await expect(page.getByRole("heading", { name: "Celebren juntos cada año" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Su primer año" })).toHaveCount(0);
  await page.getByRole("link", { name: "Agregar una fecha" }).click();

  // Un pez no tiene festejo de cada mes.
  await expect(page.getByText("Festejar cada mes durante su primer año")).toHaveCount(0);
  await elegirFecha(page, "Llegó a casa el…", fecha({ anios: -3, dias: -1 }));
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("status")).toHaveText(/Cambios guardados\./);

  // Ayer: no se abre sola, pero Inicio todavía lo ofrece.
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Coral cumplió 3 años contigo ayer" })).toBeVisible();
  await page.waitForTimeout(700);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Celebrar a Coral" }).click();
  await expect(page.getByRole("dialog", { name: "¡Coral cumplió 3 años contigo!" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // La fecha es opcional: se puede volver a dejar vacía.
  await page.goto(`/mis-mascotas/${id}/editar`);
  await page.getByLabel("Llegó a casa el…").filter({ visible: true }).click();
  await page.getByRole("dialog", { name: "Elegir fecha" }).getByRole("button", { name: "Borrar" }).click();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("status")).toHaveText(/Cambios guardados\./);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Celebrar a Coral" })).toHaveCount(0);
});

test("en el teléfono: dos el mismo día, una después de la otra", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await crearCuentaConfirmada(page, correoDePrueba("dos"));
  await registrar(page, "Max", "Perro", fecha({ anios: -1 }));
  await registrar(page, "Luna", "Gato", fecha({ anios: -4 }));

  await page.goto("/mis-mascotas");
  const primera = page.getByRole("dialog", { name: "¡Luna cumple 4 años!" });
  await expect(primera).toBeVisible();
  await expect(primera.getByText("1 de 2")).toBeVisible();
  await expect(primera.getByRole("button", { name: "Tomar foto" })).toBeVisible();
  await expect(primera.getByRole("button", { name: "Elegir de mis fotos" })).toBeVisible();
  await expect(primera.getByRole("button", { name: "Tomar o subir foto" })).toBeHidden();
  await sinViolaciones(page);
  await primera.getByRole("button", { name: "Seguir con Max" }).click();
  const segunda = page.getByRole("dialog", { name: "¡Max cumple su primer año!" });
  await expect(segunda.getByText("2 de 2")).toBeVisible();
  await segunda.getByRole("button", { name: "Ahora no" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
