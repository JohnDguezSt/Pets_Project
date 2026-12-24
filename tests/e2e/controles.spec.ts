import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";

/** Controles propios (maqueta, sección 13): nada usa el aspecto del navegador. */
const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test.beforeEach(async ({ page }) => {
  await page.goto("/dev/catalogo");
});

test("la lista se abre hacia abajo si cabe y hacia arriba si no", async ({ page }) => {
  const grupo = page.getByLabel("Grupo").first();
  const lista = page.getByRole("listbox", { name: "Grupo" });

  // Con el campo arriba de la pantalla, abre hacia abajo.
  await grupo.evaluate((campo) => window.scrollBy(0, campo.getBoundingClientRect().top - 80));
  await grupo.click();
  await expect(lista).toBeVisible();
  await expect(lista).toHaveAttribute("data-placement", "bottom");
  const abajo = await lista.boundingBox();
  const campoArriba = await grupo.boundingBox();
  expect(abajo!.y).toBeGreaterThan(campoArriba!.y + campoArriba!.height);
  await page.keyboard.press("Escape");
  await expect(lista).toBeHidden();

  // Con el campo al pie de la pantalla, abre hacia arriba y no se sale de ella.
  await grupo.evaluate((campo) => window.scrollBy(0, campo.getBoundingClientRect().bottom - window.innerHeight + 16));
  await grupo.click();
  await expect(lista).toHaveAttribute("data-placement", "top");
  const arriba = await lista.boundingBox();
  const campoAbajo = await grupo.boundingBox();
  expect(arriba!.y + arriba!.height).toBeLessThanOrEqual(campoAbajo!.y);
  expect(arriba!.y).toBeGreaterThanOrEqual(0);
});

test("al abrir, la lista se centra en la opción elegida", async ({ page }) => {
  const grupo = page.getByLabel("Grupo").first();
  await grupo.click();
  await page.getByRole("option", { name: "Pez" }).click();
  await expect(grupo).toHaveText("Pez");
  await expect(page.locator('input[name="group"]').first()).toHaveValue("fish");

  await grupo.click();
  const elegida = page.getByRole("option", { name: "Pez" });
  await expect(elegida).toHaveAttribute("aria-selected", "true");
  await expect(elegida).toBeInViewport();
  // La opción resaltada para el teclado empieza en la elegida.
  await expect(grupo).toHaveAttribute("aria-activedescendant", (await elegida.getAttribute("id"))!);
});

test("la lista se maneja con el teclado y se anuncia bien", async ({ page }) => {
  const grupo = page.getByLabel("Grupo").first();
  await grupo.focus();
  await page.keyboard.press("ArrowDown");
  await expect(grupo).toHaveAttribute("aria-expanded", "true");
  const resaltada = () => grupo.getAttribute("aria-activedescendant").then((id) => page.locator(`[id="${id}"]`));

  await expect(await resaltada()).toHaveText("Perro");
  await page.keyboard.press("ArrowDown");
  await expect(await resaltada()).toHaveText("Gato");
  await page.keyboard.press("End"); // «Otro» está deshabilitada: se queda en la última habilitada
  await expect(await resaltada()).toHaveText("Pez");
  await page.keyboard.type("ma");
  await expect(await resaltada()).toHaveText("Mamífero pequeño");

  const results = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);

  await page.keyboard.press("Enter");
  await expect(grupo).toHaveAttribute("aria-expanded", "false");
  await expect(grupo).toBeFocused();
  await expect(grupo).toHaveText("Mamífero pequeño");
});

test("el calendario abre en la fecha elegida y se maneja con el teclado", async ({ page }) => {
  const fecha = page.getByLabel("Fecha aproximada de nacimiento").first();
  await fecha.click();
  const calendario = page.getByRole("dialog", { name: "Elegir fecha" }).first();
  await expect(calendario).toBeVisible();
  await expect(page.getByRole("button", { name: "4 de marzo de 2023", exact: true })).toBeFocused();
  await expect(calendario.getByRole("combobox", { name: "Mes del calendario" })).toHaveText("Marzo");
  await expect(calendario.getByRole("combobox", { name: "Año del calendario" })).toHaveText("2023");

  const results = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);

  await page.keyboard.press("ArrowDown"); // una semana después
  await page.keyboard.press("PageDown"); // un mes después
  await expect(page.getByRole("button", { name: "11 de abril de 2023", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(calendario).toBeHidden();
  await expect(fecha).toBeFocused();
  await expect(fecha).toHaveText("11 de abril de 2023");
  await expect(page.locator('input[name="birth"]').first()).toHaveValue("2023-04-11");

  // La lista de años también abre en el año elegido.
  await fecha.click();
  await calendario.getByRole("combobox", { name: "Año del calendario" }).click();
  await expect(page.getByRole("option", { name: "2023" })).toBeInViewport();
  await page.keyboard.press("Escape"); // cierra solo la lista
  await expect(calendario).toBeVisible();
  await page.keyboard.press("Escape"); // ahora el calendario
  await expect(calendario).toBeHidden();
  await expect(fecha).toBeFocused();
});

test("las casillas y las opciones no usan el aspecto del navegador", async ({ page }) => {
  const appearance = await page
    .locator('input[type="checkbox"], input[type="radio"]')
    .evaluateAll((inputs) => inputs.map((input) => getComputedStyle(input).appearance));
  expect(appearance.length).toBeGreaterThan(0);
  expect(appearance.every((value) => value === "none")).toBe(true);
});

/** Simula el teclado del teléfono: solo encoge la parte visible de la pantalla (visualViewport). */
const teclado = (page: Page, alto: number) =>
  page.evaluate((alto) => {
    const vista = window.visualViewport!;
    Object.defineProperty(vista, "height", { configurable: true, get: () => window.innerHeight - alto });
    vista.dispatchEvent(new Event("resize"));
  }, alto);

/** La lista queda junto al campo sin taparlo: 8 px por debajo o 16 px por encima (ahí cae su sombra). */
const pegadaA = (lista: Locator, campo: Locator) =>
  expect
    .poll(async () => {
      const [panel, caja] = [(await lista.boundingBox())!, (await campo.boundingBox())!];
      return (await lista.getAttribute("data-placement")) === "top"
        ? caja.y - (panel.y + panel.height) - 16
        : panel.y - (caja.y + caja.height) - 8;
    })
    .toBeCloseTo(0, 0);

for (const lado of ["top", "bottom"] as const) {
  test(`con el teclado abierto, la lista filtrada sigue pegada al campo (${lado})`, async ({ page }) => {
    const raza = page.getByLabel("Raza").first();
    const lista = page.getByRole("listbox", { name: "Raza" });
    const pegada = () => pegadaA(lista, raza);

    await raza.evaluate((campo, lado) => {
      const caja = campo.getBoundingClientRect();
      window.scrollBy(0, lado === "top" ? caja.bottom - window.innerHeight + 16 : caja.top - 80);
    }, lado);
    await raza.click();
    await expect(lista).toHaveAttribute("data-placement", lado);
    await pegada();

    // Sale el teclado y el navegador sube el campo para que se vea.
    await teclado(page, 300);
    await raza.evaluate((campo) => window.scrollBy(0, campo.getBoundingClientRect().top - 250));
    await pegada();

    await raza.pressSequentially("g");
    await expect(lista.getByRole("option")).toHaveCount(4);
    await pegada();
    await raza.pressSequentially("o");
    await expect(lista.getByRole("option")).toHaveCount(1);
    await pegada();

    // Nada queda debajo del teclado.
    const panel = (await lista.boundingBox())!;
    expect(panel.y).toBeGreaterThanOrEqual(0);
    expect(panel.y + panel.height).toBeLessThanOrEqual(await page.evaluate(() => window.visualViewport!.height));

    await lista.getByRole("option", { name: "Golden retriever" }).click();
    await expect(raza).toHaveValue("Golden retriever");
    await expect(lista).toBeHidden();
  });
}

test("una lista recortada por falta de espacio se puede recorrer hasta el final", async ({ page }) => {
  const raza = page.getByLabel("Raza").first();
  const lista = page.getByRole("listbox", { name: "Raza" });
  await raza.evaluate((campo) => window.scrollBy(0, campo.getBoundingClientRect().top - 200));
  await teclado(page, await page.evaluate(() => window.innerHeight - 460));
  await raza.click();
  await expect(lista).toBeVisible();
  await lista.evaluate((panel) => panel.scrollTo(0, panel.scrollHeight));
  await page.waitForTimeout(200);
  expect(await lista.evaluate((panel) => panel.scrollHeight - panel.clientHeight - panel.scrollTop)).toBeLessThan(2);
});

test("el calendario se recoloca cuando se cierra el teclado", async ({ page }) => {
  const fecha = page.getByLabel("Fecha aproximada de nacimiento").first();
  const calendario = page.getByRole("dialog", { name: "Elegir fecha" }).first();
  await fecha.evaluate((campo) => window.scrollBy(0, campo.getBoundingClientRect().top - 100));
  await teclado(page, 350);
  await fecha.click();
  await expect(calendario).toBeVisible();
  await teclado(page, 0);
  await pegadaA(calendario, fecha);
  expect(await calendario.evaluate((panel) => panel.scrollHeight - panel.clientHeight)).toBeLessThan(2);
});
