import { expect, type Page, test } from "@playwright/test";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { registrarMascota } from "./helpers/mascotas";

/*
 * Todo elemento entra y sale animado (regla de Johnatan, 2026-12-18): aquí, el
 * cambio de pantalla, con los enlaces y con el botón de atrás del navegador.
 * Contra Supabase LOCAL; crea una cuenta con correo: solo en escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

type Recorder = { seen: Set<string> };

/** Anota desde ahora las animaciones del cambio de pantalla: «cambio» con los enlaces, «volver» con el navegador. */
async function anotar(page: Page) {
  await page.evaluate(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    const look = () => {
      if ((window as unknown as Recorder).seen !== seen) return;
      for (const animation of document.getAnimations()) {
        const { effect } = animation;
        if (!(effect instanceof KeyframeEffect) || !("animationName" in animation)) continue;
        const where = effect.pseudoElement?.startsWith("::view-transition") ? "cambio" : effect.target?.matches("main, [data-screen], [inert]") ? "volver" : null;
        if (where) seen.add(`${where} ${animation.animationName}`);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  return () => page.evaluate(() => [...(window as unknown as Recorder).seen]);
}

const visibles = (page: Page) => page.locator("main").filter({ visible: true });

test("sin sesión, las pantallas salen y entran animadas, también al volver", async ({ page }) => {
  await page.goto("/");
  const vistas = await anotar(page);

  await page.getByRole("link", { name: "Ya tengo cuenta" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await expect.poll(vistas).toEqual(expect.arrayContaining(["cambio motion-fade-out", "cambio motion-rise-in"]));

  await page.goBack();
  await expect.poll(vistas).toEqual(expect.arrayContaining(["volver motion-fade-out", "volver motion-rise-in"]));
  await expect(visibles(page)).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Ya tengo cuenta" })).toBeVisible();
});

test("con sesión, las pantallas salen y entran animadas, también al volver", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("animaciones"));
  await expect(page.getByRole("heading", { level: 1, name: "Hola" })).toBeVisible();
  const vistas = await anotar(page);

  await page.getByRole("link", { name: "Agenda", exact: true }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/agenda$/);
  await expect.poll(vistas).toEqual(expect.arrayContaining(["cambio motion-fade-out", "cambio motion-rise-in"]));

  await page.goBack();
  await expect.poll(vistas).toEqual(expect.arrayContaining(["volver motion-fade-out", "volver motion-fade-in"]));
  await expect(visibles(page)).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "Hola" })).toBeVisible();
});

test("Cuenta: solo cambia la sección, con entrada y salida, también al volver", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("animaciones-cuenta"));
  await page.goto("/cuenta/perfil");
  await expect(page.getByRole("button", { name: "Guardar cambios" })).toBeVisible();
  const nombre = await page.getByRole("button", { name: "Cerrar sesión" }).filter({ visible: true }).elementHandle();
  const vistas = await anotar(page);

  await page.getByRole("navigation", { name: "Secciones de tu cuenta" }).getByRole("link", { name: "Avisos" }).click();
  await expect(page).toHaveURL(/\/cuenta\/avisos$/);
  await expect.poll(vistas).toEqual(expect.arrayContaining(["cambio motion-fade-out", "cambio motion-rise-in"]));
  expect(await nombre!.isVisible()).toBe(true);

  await page.goBack();
  await expect.poll(vistas).toEqual(expect.arrayContaining(["volver motion-fade-out", "volver motion-fade-in"]));
  await expect(page.getByRole("button", { name: "Guardar cambios" }).filter({ visible: true })).toHaveCount(1);
  expect(await nombre!.isVisible()).toBe(true);
});

test("en la ventana de una rutina, cada parte de la frase entra y sale animada", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("animaciones-rutina"));
  const id = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  await page.goto(`/mis-mascotas/${id}?vista=dia&rutina=1`);
  const ventana = page.getByRole("dialog");
  await ventana.getByRole("button", { name: "Paseo" }).click();
  await ventana.getByRole("button", { name: "todos los días" }).click();
  await expect(ventana.getByRole("group", { name: "¿Cada cuándo?" })).toBeVisible();

  const vistas = await anotar(page);
  await ventana.getByRole("button", { name: "a cualquier hora" }).click();
  await expect(ventana.getByRole("group", { name: "¿En qué momento?" })).toBeVisible();
  await expect.poll(vistas).toEqual(expect.arrayContaining(["cambio motion-fade-out", "cambio motion-shift-in"]));
});
