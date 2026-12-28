import { expect, test } from "@playwright/test";
import { skyAt, untilNextSky } from "../../src/features/home/sky";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { sinViolaciones } from "./helpers/mascotas";

test("la hora decide el cielo y cuándo cambia", () => {
  expect([0, 5, 6, 11, 12, 18, 19, 23].map(skyAt)).toEqual(["night", "night", "morning", "morning", "afternoon", "afternoon", "night", "night"]);
  const horas = (hour: number, minute = 0) => untilNextSky(new Date(2026, 11, 28, hour, minute)) / 3_600_000;
  expect([horas(5, 30), horas(6), horas(12), horas(19), horas(23)]).toEqual([0.5, 6, 7, 11, 7]);
});

test("Inicio: el cielo y su escena cambian con la hora, y nada se mueve con «reducir movimiento»", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("cielo"));
  const cielo = page.locator("html");
  const saludo = page.getByRole("heading", { level: 1 }).filter({ visible: true });
  const barra = page.locator('meta[name="theme-color"]');
  const enMovimiento = () =>
    page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity && a.playState === "running").length);

  const tonos = new Set<string | null>();
  for (const [hora, nombre, texto] of [
    ["09:00", "morning", "rgb(26, 26, 30)"],
    ["15:00", "afternoon", "rgb(26, 26, 30)"],
    ["22:00", "night", "rgb(255, 255, 255)"],
  ] as const) {
    await page.clock.setFixedTime(new Date(`2026-12-28T${hora}:00`));
    await page.goto("/");
    await expect(cielo).toHaveAttribute("data-sky", nombre);
    await expect(saludo).toHaveCSS("color", texto);
    await expect(barra).not.toHaveAttribute("content", "#f5f5f3");
    tonos.add(await barra.getAttribute("content"));
    // «Lo que sigue» llega después que el resto: medir antes lo agarraría a media entrada.
    await expect(page.getByRole("main").locator('a[data-variant="next"]').filter({ visible: true })).toBeVisible();
    await sinViolaciones(page);
  }
  expect(tonos.size).toBe(3);

  // De noche: cuatro nubes y dos grupos de estrellas (las aves son de la tarde).
  await expect.poll(enMovimiento).toBe(6);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(enMovimiento).toBe(0);

  // Las demás pantallas conservan su fondo neutro.
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Agenda" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/agenda$/);
  await expect(barra).toHaveAttribute("content", "#f5f5f3");
});

test("Inicio en computadora: el anuncio va debajo del menú si cabe completo; si no, en la página, y nunca dos", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("anuncio-lado"));
  await page.goto("/");
  const anuncio = page.getByRole("link", { name: /Anúnciate aquí/ });
  const menu = page.getByRole("navigation", { name: "Principal" }).filter({ visible: true });
  for (const [width, height, alLado] of [
    [1440, 900, true],
    [1024, 832, true],
    [1366, 736, true],
    [1366, 650, false],
    [820, 1180, false],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(anuncio.filter({ visible: true })).toHaveCount(1);
    const caja = (await anuncio.filter({ visible: true }).boundingBox())!;
    if (alLado) {
      const barra = (await menu.boundingBox())!;
      expect(caja.y).toBeGreaterThanOrEqual(barra.y + barra.height);
      expect(caja.x + caja.width).toBeLessThanOrEqual(barra.x + barra.width + 1);
      expect(caja.y + caja.height).toBeLessThanOrEqual(height);
    } else if (width > 1000) expect(caja.x).toBeGreaterThan(240);
  }
});
