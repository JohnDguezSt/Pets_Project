import { expect, test, type Page } from "@playwright/test";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { TELEFONO } from "./helpers/mascotas";

// Playwright esconde las barras de scroll; aquí importan: al quitarlas, nada debe brincar.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const desplazado = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

/** Rueda del ratón sobre un punto; devuelve cuánto quedó desplazada la página. */
async function rueda(page: Page, x: number, y: number, giro: number) {
  await page.mouse.move(x, y);
  for (let vez = 0; vez < 4; vez++) await page.mouse.wheel(0, giro);
  // Lo que tarda el navegador en aplicar el giro.
  await page.waitForTimeout(400);
  return desplazado(page);
}

test("con una ventana abierta el fondo no se mueve, nada brinca y al cerrar sigue donde estaba", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("fondo-quieto"));
  // Bajita: la página y la ventana necesitan desplazarse.
  await page.setViewportSize({ width: 1280, height: 420 });
  await page.goto("/cuenta/datos");
  const abrir = page.getByRole("button", { name: "Eliminar mi cuenta" });
  await abrir.scrollIntoViewIfNeeded();
  await expect.poll(() => rueda(page, 900, 200, 40)).toBeGreaterThan(0);
  const antes = await desplazado(page);
  const lugar = await abrir.boundingBox();

  await abrir.click();
  const ventana = page.getByRole("dialog", { name: "¿Eliminar tu cuenta?" });
  await expect(ventana).toBeVisible();
  expect(await abrir.boundingBox()).toEqual(lugar);

  // Sobre el fondo, y sobre la ventana hasta pasar su final.
  expect(await rueda(page, 5, 200, 600)).toBe(antes);
  expect(await rueda(page, 5, 200, -600)).toBe(antes);
  const caja = (await ventana.boundingBox())!;
  const [x, y] = [caja.x + caja.width / 2, caja.y + caja.height / 2];
  expect(await rueda(page, x, y, 600)).toBe(antes);
  const contenido = await ventana.evaluate((dialogo) =>
    Math.max(...Array.from(dialogo.querySelectorAll("*"), (elemento) => elemento.scrollTop)),
  );
  expect(contenido, "lo largo de la ventana sí se desplaza").toBeGreaterThan(0);
  expect(await rueda(page, x, y, 600)).toBe(antes);

  await page.keyboard.press("Escape");
  await expect(ventana).toBeHidden();
  expect(await desplazado(page)).toBe(antes);
  expect(await abrir.boundingBox()).toEqual(lugar);
  // Y la página vuelve a desplazarse.
  expect(await rueda(page, 900, 200, -600)).toBeLessThan(antes);
});

test("en el teléfono, arrastrar el dedo con una ventana abierta no mueve el fondo", async ({ browser }) => {
  const contexto = await browser.newContext({ baseURL: "http://localhost:3100", viewport: TELEFONO, hasTouch: true, isMobile: true });
  const page = await contexto.newPage();
  await crearCuentaConfirmada(page, correoDePrueba("fondo-dedo"));
  await page.setViewportSize({ width: 412, height: 560 });
  await page.goto("/cuenta/datos");
  const dedo = await contexto.newCDPSession(page);
  const tocar = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
    dedo.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x: 200, y }] });
  const arrastrar = async (y: number, distancia: number) => {
    await tocar("touchStart", y);
    for (let paso = 1; paso <= 10; paso++) {
      await tocar("touchMove", y + (distancia * paso) / 10);
      await page.waitForTimeout(16);
    }
    await tocar("touchEnd");
    // La inercia del dedo al soltar.
    await page.waitForTimeout(500);
    return desplazado(page);
  };
  await expect(page.getByRole("button", { name: "Eliminar mi cuenta" })).toBeVisible();
  expect(await arrastrar(300, -120), "sin ventana, la página sí se mueve").toBeGreaterThan(0);

  await page.getByRole("button", { name: "Eliminar mi cuenta" }).click();
  const ventana = page.getByRole("dialog", { name: "¿Eliminar tu cuenta?" });
  await expect(ventana).toBeVisible();
  await page.waitForTimeout(500);
  const antes = await desplazado(page);
  expect(await arrastrar(400, -300)).toBe(antes);
  const contenido = await ventana.evaluate((dialogo) =>
    Math.max(...Array.from(dialogo.querySelectorAll("*"), (elemento) => elemento.scrollTop)),
  );
  expect(contenido, "lo largo de la ventana sí se desplaza").toBeGreaterThan(0);
  expect(await arrastrar(400, -300), "ni al llegar al final de la ventana").toBe(antes);
  expect(await arrastrar(300, 200)).toBe(antes);

  await page.keyboard.press("Escape");
  await expect(ventana).toBeHidden();
  expect(await desplazado(page)).toBe(antes);
  await contexto.close();
});
