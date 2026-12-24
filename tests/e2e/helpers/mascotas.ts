import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";

const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** Un solo aspecto (sin tema claro/oscuro): basta con revisar una vez. */
export async function sinViolaciones(page: Page) {
  // Next transmite el <title> después del contenido: se espera a que llegue para no revisar una página a medias.
  await expect(page).toHaveTitle(/\S/);
  // Lo que llega del servidor entra con un fundido corto: a media animación los colores aún no son los finales.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
  );
  const results = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

export type Alta = {
  nombre: string;
  /** Botón rápido de especie («Gato», «Perro»…). */
  especie: string;
  /** Paso 2: rellena el nacimiento; sin él se omite el paso. */
  nacimiento?: (page: Page) => Promise<void>;
  /** Paso 3: sexo y esterilización. */
  datos?: (page: Page) => Promise<void>;
  /** Paso 4: señas y microchip; sin ellos se omite el paso. */
  identidad?: (page: Page) => Promise<void>;
};

/** Tamaño de teléfono: ahí «Registrar mascota» va por pasos. */
export const TELEFONO = { width: 412, height: 839 };

/**
 * Recorre «Registrar mascota» por pasos, en tamaño de teléfono, hasta guardar
 * (paso 4), y regresa al tamaño que tenía. Devuelve el identificador.
 */
export async function registrarMascota(page: Page, alta: Alta): Promise<string> {
  const antes = page.viewportSize();
  await page.setViewportSize(TELEFONO);
  await page.goto("/mis-mascotas/nueva");
  await page.getByRole("button", { name: "Empezar" }).click();
  await page.getByLabel("Nombre").filter({ visible: true }).fill(alta.nombre);
  await page.getByRole("radio", { name: alta.especie, exact: true }).check();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Paso 2 de 5").filter({ visible: true })).toBeVisible();
  if (alta.nacimiento) {
    await alta.nacimiento(page);
    await page.getByRole("button", { name: "Continuar" }).click();
  } else {
    await page.getByRole("button", { name: "Omitir este paso" }).click();
  }
  await expect(page.getByText("Paso 3 de 5").filter({ visible: true })).toBeVisible();
  if (alta.datos) await alta.datos(page);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Paso 4 de 5").filter({ visible: true })).toBeVisible();
  if (alta.identidad) {
    await alta.identidad(page);
    await page.getByRole("button", { name: "Guardar y seguir" }).click();
  } else {
    await page.getByRole("button", { name: "Omitir este paso" }).click();
  }
  await expect(page).toHaveURL(/\/mis-mascotas\/[0-9a-f-]{36}\/foto\?alta=1$/);
  if (antes) await page.setViewportSize(antes);
  return new URL(page.url()).pathname.split("/")[2]!;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Nombre del mes como lo muestran las listas: «Junio». */
export function nombreDeMes(mes: number) {
  const nombre = MESES[mes - 1]!;
  return nombre.charAt(0).toUpperCase() + nombre.slice(1);
}

/** Elige una opción en una lista propia (Select): abre el campo y toca la opción. */
export async function elegir(page: Page, etiqueta: string, opcion: string) {
  await page.getByLabel(etiqueta, { exact: true }).filter({ visible: true }).click();
  await page.getByRole("listbox").filter({ visible: true }).getByRole("option", { name: opcion, exact: true }).click();
}

/** Elige una fecha (AAAA-MM-DD) con el calendario propio: año, mes y día. */
export async function elegirFecha(page: Page, etiqueta: string | RegExp, fecha: string) {
  const [anio, mes, dia] = fecha.split("-").map(Number) as [number, number, number];
  await page.getByLabel(etiqueta, { exact: true }).filter({ visible: true }).click();
  const calendario = page.getByRole("dialog", { name: "Elegir fecha" });
  await expect(calendario).toBeVisible();
  await elegir(page, "Año del calendario", String(anio));
  await elegir(page, "Mes del calendario", nombreDeMes(mes));
  await calendario.getByRole("button", { name: `${dia} de ${MESES[mes - 1]} de ${anio}`, exact: true }).click();
  await expect(calendario).toBeHidden();
}

/** Toca un interruptor y espera a que el servidor lo guarde: se ve cambiado antes de guardarse. */
export async function cambiar(interruptor: Locator) {
  await interruptor.click();
  await expect(interruptor).toHaveAttribute("aria-busy", "false");
}
