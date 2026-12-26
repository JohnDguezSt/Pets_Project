import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = [
  { name: "Inicio", path: "/" },
  { name: "Catálogo", path: "/dev/catalogo" },
  { name: "Entrar", path: "/entrar" },
  { name: "Crear cuenta", path: "/crear-cuenta" },
  { name: "Recuperar contraseña", path: "/recuperar" },
  { name: "Página que no existe", path: "/no-existe" },
  { name: "Confirmar enlace", path: "/auth/confirmar?token_hash=x&type=email" },
];

/** WCAG 2.2 AA es la referencia del proyecto (doc. 16). */
const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const { name, path } of pages) {
  test(`${name} cumple WCAG 2.2 AA`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });

  test(`${name} no desborda horizontalmente`, async ({ page }) => {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test("el foco con teclado es visible", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium");
  await page.goto("/dev/catalogo");
  await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });
  expect(outline).not.toBeNull();
  expect(outline?.style).not.toBe("none");
  expect(outline?.width ?? 0).toBeGreaterThanOrEqual(2);
});

test("los campos con error se anuncian como inválidos", async ({ page }) => {
  await page.goto("/dev/catalogo");
  const weight = page.getByLabel("Peso en kg").filter({ visible: true }).first();
  await expect(weight).toHaveAttribute("aria-invalid", "true");
  await expect(weight).toHaveAccessibleDescription(/mayor que 0/);
});

test("el catálogo muestra la zona de tinta junto a la de marfil", async ({ page }) => {
  await page.goto("/dev/catalogo");
  const [base, ink] = await Promise.all(
    ["page", "ink"].map((tone) =>
      page.locator(`[data-tone="${tone}"]`).first().evaluate((el) => getComputedStyle(el).backgroundColor),
    ),
  );
  expect(ink).not.toBe(base);
});

test("la app se ve igual aunque el sistema prefiera el modo oscuro", async ({ page }) => {
  const colors: string[] = [];
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    colors.push(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor));
  }
  expect(colors[1]).toBe(colors[0]);
});
