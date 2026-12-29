import { expect, test } from "@playwright/test";
import { skyAt } from "../../src/features/home/sky";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { sinViolaciones } from "./helpers/mascotas";

// Una zona desconocida usa el meridiano de su hora: el mediodía cae a las 12 en cualquier equipo.
const cielo = (dia: string, hora: string) => {
  const { name, vars } = skyAt(new Date(`${dia}T${hora}:00`), "Otra/Ciudad");
  return { name, v: (clave: string) => Number(vars[`--${clave}`]) };
};

test("el sol sale, cruza y se oculta, y el cielo cambia poco a poco", () => {
  const dia = "2026-12-28";
  expect(["02:00", "09:00", "15:00", "22:00"].map((hora) => cielo(dia, hora).name)).toEqual(["night", "morning", "afternoon", "night"]);
  // De izquierda a derecha, y más alto a mediodía.
  const alturas = ["07:00", "09:00", "12:00", "15:00", "17:00"].map((hora) => cielo(dia, hora));
  for (let i = 1; i < alturas.length; i++) expect(alturas[i]!.v("sun-along")).toBeGreaterThan(alturas[i - 1]!.v("sun-along"));
  expect(alturas[2]!.v("sun-height")).toBeCloseTo(1, 1);
  // De noche, detrás de la colina; la luna, al revés.
  expect(cielo(dia, "23:00").v("sun-height")).toBeLessThan(0);
  expect(cielo(dia, "23:00").v("moon-height")).toBeGreaterThan(0.8);
  expect(cielo(dia, "02:00").v("moon-height")).toBeGreaterThan(0.8);
  expect(cielo(dia, "12:00").v("moon-height")).toBeLessThan(0);
  // Ningún minuto da un salto, tampoco a medianoche.
  for (let minuto = 1; minuto <= 1440; minuto++) {
    const [antes, ahora] = [minuto - 1, minuto].map((m) => skyAt(new Date(2026, 11, 28, 0, m), "Otra/Ciudad").vars);
    for (const clave of ["--sky-night", "--sky-morning", "--sky-dusk", "--sun-along", "--moon-along"] as const) {
      // Lo que no se ve sí salta: la luna a mediodía y, a medianoche, el sol y el tono de la mañana.
      if (clave === "--moon-along" && Number(ahora!["--moon-height"]) < 0) continue;
      if (/sun|morning/.test(clave) && Number(ahora!["--sky-night"]) === 1) continue;
      expect(Math.abs(Number(ahora![clave]) - Number(antes![clave])), `${clave} a los ${minuto} min`).toBeLessThan(0.03);
    }
  }
});

test("a qué hora sale y se pone el sol en Mazatlán", () => {
  // Con el reloj de Mazatlán (UTC-7), sea cual sea el de quien corre la prueba.
  const minutosDeDiferencia = 420 - new Date(2026, 11, 29).getTimezoneOffset();
  test.skip(minutosDeDiferencia !== 0, "solo en la zona horaria de Mazatlán");
  const alto = (hora: string) => Number(skyAt(new Date(`2026-12-29T${hora}:00`), "America/Mazatlan").vars["--sun-height"]);
  expect([alto("06:41") < 0, alto("06:51") > 0, alto("17:25") > 0, alto("17:35") < 0]).toEqual([true, true, true, true]);
});

test("la luna lleva su fase real", () => {
  const luna = (instante: string) => {
    const { vars } = skyAt(new Date(instante), "America/Mazatlan");
    return [Number(vars["--moon-lit"]), vars["--moon-side"]];
  };
  // Fechas del calendario astronómico (UTC).
  expect(luna("2026-08-12T17:37:00Z")[0]).toBeLessThan(0.01); // nueva: eclipse de sol
  expect(luna("2026-12-24T01:28:00Z")[0]).toBeGreaterThan(0.99); // llena
  expect(luna("2026-12-30T18:59:00Z")[0]).toBeCloseTo(0.5, 1); // cuarto menguante
  expect(luna("2026-12-30T18:59:00Z")[1]).toBe("-1");
  expect(luna("2026-12-20T00:00:00Z")[1]).toBe("1"); // creciente
});

test("Inicio: el cielo cambia con la hora, y nada se mueve con «reducir movimiento»", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("cielo"));
  const html = page.locator("html");
  const saludo = page.getByRole("heading", { level: 1 }).filter({ visible: true });
  const barra = page.locator('meta[name="theme-color"]');
  const enMovimiento = () =>
    page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity && a.playState === "running").length);

  const tonos = new Set<string | null>();
  for (const [hora, nombre, texto] of [
    ["09:00", "morning", "color(srgb 0.101961 0.101961 0.117647)"],
    ["15:00", "afternoon", "color(srgb 0.101961 0.101961 0.117647)"],
    ["22:00", "night", "color(srgb 1 1 1)"],
  ] as const) {
    await page.clock.setFixedTime(new Date(`2026-12-28T${hora}:00`));
    await page.goto("/");
    await expect(html).toHaveAttribute("data-sky", nombre);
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

test("Inicio: con la app abierta el sol avanza cada minuto, nace en su lugar y no pasa detrás del saludo", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("sol"));
  const avance = () => page.evaluate(() => Number(document.documentElement.style.getPropertyValue("--sun-along")));
  await page.clock.install({ time: new Date("2026-12-28T10:00:30") });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
  const antes = await avance();
  await page.clock.runFor(61_000);
  await expect.poll(avance).toBeGreaterThan(antes);

  // A mediodía, en lo más alto, el disco queda bajo el saludo (o a su derecha), también con dos renglones.
  await page.clock.setSystemTime(new Date("2026-12-28T12:00:00"));
  await page.clock.runFor(61_000);
  for (const nombre of ["Hola, Ana", "Hola, Maximiliano Alejandro"]) {
    await expect(async () => {
      const [texto, disco] = await page.evaluate((contenido) => {
        const h1 = [...document.querySelectorAll("h1")].find((uno) => uno.getClientRects().length)!;
        h1.textContent = contenido;
        const rango = document.createRange();
        rango.selectNodeContents(h1);
        const sol = document.querySelector("[data-sun]")!;
        return [rango.getBoundingClientRect().toJSON(), sol.getBoundingClientRect().toJSON()] as [DOMRect, DOMRect];
      }, nombre);
      expect(disco.top >= texto.bottom - 2 || disco.left >= texto.right).toBe(true);
    }).toPass({ timeout: 5_000 });
  }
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
