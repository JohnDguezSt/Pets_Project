import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { correoDePrueba } from "./helpers/correo";
import { cerrarSesion, CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { cambiar, elegir, elegirFecha, registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/*
 * Cuenta de la persona contra Supabase LOCAL. Crean cuentas con correo, así
 * que corren solo en el proyecto de escritorio; el tamaño de teléfono se fija
 * en la prueba que lo necesita.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});
test.use({ timezoneId: "America/Mazatlan" });

const NUEVA = "otra frase larga de prueba";
const campo = (page: Page, etiqueta: string) => page.getByLabel(etiqueta, { exact: true }).filter({ visible: true });

async function entrar(page: Page, correo: string, contrasena: string) {
  await page.goto("/entrar");
  await campo(page, "Correo electrónico").fill(correo);
  await campo(page, "Contraseña").fill(contrasena);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test("perfil: nombre y zona horaria se guardan y se usan en la app", async ({ page }) => {
  const correo = correoDePrueba("perfil-cuenta");
  await crearCuentaConfirmada(page, correo);
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Cuenta" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(page.getByText(correo).filter({ visible: true }).first()).toBeVisible();
  await expect(campo(page, "Zona horaria")).toHaveText(/Mazatlán/);
  await sinViolaciones(page);

  await campo(page, "¿Cómo te llamas?").fill("  Ana  ");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Cambios guardados").filter({ visible: true })).toBeVisible();
  // La zona se guarda al elegirla, y la hora de la tarjeta es la de ahí.
  const guardado = page.waitForResponse((respuesta) => respuesta.request().method() === "POST");
  await elegir(page, "Zona horaria", "Tijuana (hora del noroeste)");
  await guardado;
  const enTijuana = () => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Tijuana", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  await expect.poll(async () => (await page.locator("main time").filter({ visible: true }).textContent()) === enTijuana()).toBe(true);

  await page.reload();
  await expect(campo(page, "¿Cómo te llamas?")).toHaveValue("Ana");
  await expect(campo(page, "Zona horaria")).toHaveText(/Tijuana/);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /Hola, Ana/ })).toBeVisible();
});

test("colores: la combinación elegida cambia toda la app y se conserva en otro dispositivo", async ({ page, browser }) => {
  const correo = correoDePrueba("colores");
  await crearCuentaConfirmada(page, correo);
  await page.goto("/cuenta/apariencia");
  const combinaciones = page.getByRole("group", { name: "Elige tu combinación" });
  await expect(combinaciones.getByRole("button")).toHaveCount(8);
  await expect(combinaciones.getByRole("button", { name: "Laguna" })).toHaveAttribute("aria-pressed", "true");
  // Oscuras y claras: el texto cambia para que siempre se lea.
  for (const [nombre, clave] of [["Menta", "menta"], ["Rosa", "rosa"], ["Cereza", "cereza"]] as const) {
    const guardado = page.waitForResponse((respuesta) => respuesta.request().method() === "POST");
    await combinaciones.getByRole("button", { name: nombre }).click();
    await guardado;
    await expect(combinaciones.getByRole("button", { name: nombre })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("data-colors", clave);
    // La muestra dice cuál quedó, y el anillo llega a su círculo.
    const muestra = page.getByRole("main").getByText("Así se ve");
    await expect(muestra.locator("[data-on]")).toHaveText(nombre);
    await expect
      .poll(() =>
        combinaciones.evaluate((grupo) => {
          const [x = 0, y = 0] = getComputedStyle(grupo, "::after").translate.split(" ").map(parseFloat);
          const origen = grupo.getBoundingClientRect();
          const circulo = grupo.querySelector('[aria-pressed="true"] > [data-circle]')!.getBoundingClientRect();
          // De centro a centro: con el cursor encima el círculo crece.
          const mitad = parseFloat(getComputedStyle(grupo).getPropertyValue("--ring-size")) / 2;
          return Math.hypot(origen.x + x + mitad - (circulo.x + circulo.width / 2), origen.y + y + mitad - (circulo.y + circulo.height / 2)) < 1.5;
        }),
      )
      .toBe(true);
    await sinViolaciones(page);
  }
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-colors", "cereza");
  await sinViolaciones(page);

  const otro = await browser.newContext({ baseURL: "http://localhost:3100" });
  const pagina = await otro.newPage();
  await entrar(pagina, correo, CONTRASENA);
  await expect(pagina.getByRole("heading", { level: 1, name: /^Hola/ })).toBeVisible();
  await expect(pagina.locator("html")).toHaveAttribute("data-colors", "cereza");
  await otro.close();
});

test("animaciones: al quitarlas todo queda quieto, también en otro dispositivo, y se pueden volver a poner", async ({ page, browser }) => {
  const correo = correoDePrueba("sin-animaciones");
  await crearCuentaConfirmada(page, correo);
  await page.goto("/cuenta/apariencia");
  const interruptor = page.getByRole("switch", { name: "Animaciones" });
  const seMueven = (una: Page) => una.evaluate(() => document.getAnimations().filter((animacion) => animacion.playState === "running").length);
  await expect(interruptor).toBeChecked();
  expect(await seMueven(page)).toBeGreaterThan(0);

  const guardado = page.waitForResponse((respuesta) => respuesta.request().method() === "POST");
  await interruptor.click();
  await guardado;
  await expect(interruptor).not.toBeChecked();
  await expect.poll(() => seMueven(page)).toBe(0);
  await sinViolaciones(page);

  // Desde antes de pintar, y también al cambiar de pantalla.
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
  await expect(interruptor).not.toBeChecked();
  await page.getByRole("link", { name: "Agenda", exact: true }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/agenda$/);
  await expect.poll(() => seMueven(page)).toBe(0);

  const otro = await browser.newContext({ baseURL: "http://localhost:3100" });
  const pagina = await otro.newPage();
  await entrar(pagina, correo, CONTRASENA);
  await expect(pagina.getByRole("heading", { level: 1, name: /^Hola/ })).toBeVisible();
  await expect(pagina.locator("html")).toHaveAttribute("data-motion", "off");
  await expect.poll(() => seMueven(pagina)).toBe(0);
  await otro.close();

  await page.goto("/cuenta/apariencia");
  await cambiar(interruptor);
  await expect(interruptor).toBeChecked();
  await expect(page.locator("html")).not.toHaveAttribute("data-motion", "off");
  await expect.poll(() => seMueven(page)).toBeGreaterThan(0);
});

test("animaciones: sin elegir manda el dispositivo, y lo elegido en Cuenta gana", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await crearCuentaConfirmada(page, correoDePrueba("movimiento-reducido"));
  await page.goto("/cuenta/apariencia");
  const interruptor = page.getByRole("switch", { name: "Animaciones" });
  await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
  await expect(interruptor).not.toBeChecked();
  await cambiar(interruptor);
  await expect(interruptor).toBeChecked();
  await page.reload();
  await expect(interruptor).toBeChecked();
  await expect(page.locator("html")).not.toHaveAttribute("data-motion", "off");
});

test("Cuenta en cada tamaño: el menú de secciones, un solo «Cerrar sesión» y los colores completos", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("cuenta-tamanos"));
  const secciones = page.getByRole("navigation", { name: "Secciones de tu cuenta" });
  for (const [width, height] of [
    [820, 1180],
    [1024, 768],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/cuenta/seguridad");
    await secciones.getByRole("link", { name: "Apariencia" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Apariencia" })).toBeAttached();
    await expect(secciones.getByRole("link", { name: "Apariencia" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("button", { name: "Cerrar sesión" }).filter({ visible: true })).toHaveCount(1);
    await expect(page.getByRole("group", { name: "Elige tu combinación" }).getByRole("button", { name: "Menta" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await sinViolaciones(page);
  }
});

test("foto: agregar, cambiar y quitar; nadie más la puede ver", async ({ page, browser }) => {
  await crearCuentaConfirmada(page, correoDePrueba("foto-cuenta"));
  await page.goto("/cuenta/perfil");
  const foto = page.locator('main img[src^="/fotos/cuenta/"]').filter({ visible: true }).first();
  const subir = async (boton: string, color: string) => {
    const buffer = await sharp({ create: { width: 900, height: 600, channels: 3, background: color } }).jpeg().toBuffer();
    // Se elige y encuadra en una ventana, en cualquier tamaño.
    const selector = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: boton }).filter({ visible: true }).click();
    await (await selector).setFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer });
    await expect(page.getByRole("dialog", { name: "Encuadrar foto" })).toBeVisible();
    await sinViolaciones(page);
    await expect(page.getByText("Círculo").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Tarjeta", { exact: true }).filter({ visible: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Usar foto" }).click();
    await expect(page.getByText("Tu foto se guardó.")).toBeVisible();
    return (await foto.getAttribute("src"))!;
  };

  const primera = await subir("Agregar foto", "#36aaa3");
  const respuesta = await page.request.get(primera);
  expect(respuesta.ok()).toBe(true);
  expect(respuesta.headers()["cache-control"]).toContain("private");
  expect((await sharp(await respuesta.body()).metadata()).exif).toBeUndefined();

  // Otra persona con sesión no puede descargarla, ni alguien sin sesión.
  const otra = await browser.newContext({ baseURL: "http://localhost:3100" });
  expect((await otra.request.get(primera)).status()).toBe(404);
  await crearCuentaConfirmada(await otra.newPage(), correoDePrueba("foto-ajena"));
  expect((await otra.request.get(primera)).status()).toBe(404);
  await otra.close();

  const escritorio = page.viewportSize()!;
  await page.setViewportSize(TELEFONO);
  await page.goto("/cuenta/perfil");
  const segunda = await subir("Cambiar foto", "#ffad32");
  await page.setViewportSize(escritorio);
  expect(segunda).not.toBe(primera);
  expect((await page.request.get(primera)).status()).toBe(404);

  await page.getByRole("button", { name: "Quitar foto" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Quitar foto" }).click();
  await expect(page.getByRole("button", { name: "Agregar foto" })).toBeVisible();
  await expect(page.locator('img[src^="/fotos/cuenta/"]').filter({ visible: true })).toHaveCount(0);
  expect((await page.request.get(segunda)).status()).toBe(404);
});

test("contraseña: pide la actual, cierra las demás sesiones y aquí sigues dentro", async ({ page, browser }) => {
  const correo = correoDePrueba("clave-cuenta");
  await crearCuentaConfirmada(page, correo);
  const refrescar = await sesionAparte(correo, CONTRASENA);

  await page.goto("/cuenta/seguridad");
  await sinViolaciones(page);
  await campo(page, "Contraseña actual").fill("no es esta contraseña");
  await campo(page, "Contraseña nueva").fill(NUEVA);
  await campo(page, "Confirma tu contraseña").fill("no es la misma");
  // Con lo que tarda un dedo: el aviso del campo no debe mover el botón mientras se toca.
  await page.getByRole("button", { name: "Cambiar contraseña" }).click({ delay: 150 });
  await expect(campo(page, "Confirma tu contraseña")).toHaveAccessibleDescription(/no coinciden/);
  // El campo avisa solo; hay que esperar además al servidor, porque al responder vacía los campos.
  await expect(page.getByText("Revisa los datos marcados.").filter({ visible: true })).toBeVisible();

  await campo(page, "Contraseña actual").fill("no es esta contraseña");
  await campo(page, "Contraseña nueva").fill(NUEVA);
  await campo(page, "Confirma tu contraseña").fill(NUEVA);
  await page.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expect(campo(page, "Contraseña actual")).toHaveAccessibleDescription(/no es tu contraseña actual/);
  await expect(campo(page, "Contraseña actual")).toBeFocused();

  await campo(page, "Contraseña actual").fill(CONTRASENA);
  await campo(page, "Contraseña nueva").fill(NUEVA);
  await campo(page, "Confirma tu contraseña").fill(NUEVA);
  await page.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expect(page.getByText("Contraseña cambiada")).toBeVisible();

  // Aquí sigue dentro; la otra sesión ya no se puede renovar.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sesiones abiertas" })).toBeVisible();
  expect(await refrescar()).toBe(false);

  const otro = await browser.newContext({ baseURL: "http://localhost:3100" });
  const pagina = await otro.newPage();
  await entrar(pagina, correo, CONTRASENA);
  await expect(pagina.getByText("El correo o la contraseña no coinciden.")).toBeVisible();
  await entrar(pagina, correo, NUEVA);
  await expect(pagina).toHaveURL(/localhost:\d+\/$/);
  await otro.close();
});

/** Abre una sesión en «otro dispositivo»; devuelve cómo saber si todavía se puede renovar. */
async function sesionAparte(correo: string, contrasena: string) {
  const pedir = (tipo: string, cuerpo: object) =>
    fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL!}/auth/v1/token?grant_type=${tipo}`, {
      method: "POST",
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, "content-type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
  const { refresh_token } = (await (await pedir("password", { email: correo, password: contrasena })).json()) as {
    refresh_token: string;
  };
  expect(refresh_token).toBeTruthy();
  return async () => (await pedir("refresh_token", { refresh_token })).ok;
}

test("en el teléfono la contraseña se cambia en una ventana", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("clave-movil"));
  await page.setViewportSize(TELEFONO);
  await page.goto("/cuenta/seguridad");
  await page.getByRole("button", { name: "Cambiar contraseña" }).filter({ visible: true }).click();
  const ventana = page.getByRole("dialog", { name: "Cambiar contraseña" });
  await expect(ventana).toBeVisible();
  await sinViolaciones(page);
  await campo(page, "Contraseña actual").fill(CONTRASENA);
  await campo(page, "Contraseña nueva").fill(NUEVA);
  await campo(page, "Confirma tu contraseña").fill(NUEVA);
  await ventana.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expect(page.getByText("Contraseña cambiada").filter({ visible: true })).toBeVisible();
  await expect(ventana).toBeHidden();
});

test("cerrar las demás sesiones deja abierta solo esta", async ({ page }) => {
  const correo = correoDePrueba("sesiones");
  await crearCuentaConfirmada(page, correo);
  const refrescar = await sesionAparte(correo, CONTRASENA);
  await page.goto("/cuenta/seguridad");
  await page.getByRole("button", { name: "Cerrar las demás" }).click();
  const ventana = page.getByRole("dialog", { name: "¿Cerrar las demás sesiones?" });
  await sinViolaciones(page);
  await ventana.getByRole("button", { name: "Cerrar las demás" }).click();
  await expect(page.getByText("Cerramos tus demás sesiones")).toBeVisible();
  await expect(ventana).toBeHidden();
  expect(await refrescar()).toBe(false);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sesiones abiertas" })).toBeVisible();
});

test("avisos: apagar los festejos los quita de Inicio", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("avisos"));
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan" }).format(new Date());
  await registrarMascota(page, {
    nombre: "Max",
    especie: "Perro",
    nacimiento: async (p) => {
      await p.getByRole("radio", { name: "Fecha exacta" }).check();
      await elegirFecha(p, "Fecha", `${Number(hoy.slice(0, 4)) - 3}${hoy.slice(4)}`);
    },
  });
  await page.goto("/cuenta/avisos");
  await sinViolaciones(page);
  const festejos = page.getByRole("switch", { name: "Cumpleaños y festejos" });
  await expect(festejos).toBeChecked();
  await cambiar(festejos);
  await expect(festejos).not.toBeChecked();
  await page.reload();
  await expect(festejos).not.toBeChecked();

  await page.goto("/");
  await expect(page.getByRole("region", { name: "Tus mascotas" }).getByText("Max")).toBeVisible();
  await expect(page.getByText(/Max cumple/)).toHaveCount(0);

  await page.goto("/cuenta/avisos");
  await cambiar(festejos);
  await expect(festejos).toBeChecked();
  await page.goto("/");
  await expect(page.getByRole("dialog", { name: "¡Feliz cumpleaños, Max!" })).toBeVisible();
});

test("en el teléfono, Cuenta es un menú y cada sección vuelve a él", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("cuenta-movil"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cuenta");
  await expect(page.getByRole("button", { name: "Guardar cambios" })).toBeHidden();
  const menu = page.getByRole("navigation", { name: "Secciones de tu cuenta" });
  for (const [seccion, contenido] of [
    ["Perfil", "Guardar cambios"],
    ["Seguridad", "Cambiar contraseña"],
    ["Apariencia", "Laguna"],
    ["Avisos", "Cumpleaños y festejos"],
  ] as const) {
    const entrada = seccion === "Perfil" ? page.getByRole("link", { name: "Mi perfil" }) : menu.getByRole("link", { name: seccion });
    await entrada.filter({ visible: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: seccion }).filter({ visible: true })).toBeVisible();
    await expect(page.getByRole("button", { name: contenido }).or(page.getByRole("switch", { name: contenido })).filter({ visible: true }).first()).toBeVisible();
    await sinViolaciones(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByRole("link", { name: "Volver a Cuenta" }).filter({ visible: true }).click();
    await expect(menu).toBeVisible();
  }
  await sinViolaciones(page);
  // «Cerrar sesión» está una sola vez, en el menú.
  await expect(page.getByRole("button", { name: "Cerrar sesión" }).filter({ visible: true })).toHaveCount(1);
  await cerrarSesion(page);
  await expect(page.getByRole("link", { name: "Ya tengo cuenta" })).toBeVisible();
  await page.goto("/cuenta");
  await expect(page).toHaveURL(/\/entrar\?siguiente=%2Fcuenta$/);
});
