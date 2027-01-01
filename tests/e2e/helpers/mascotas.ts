import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";

const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** Un solo aspecto (sin tema claro/oscuro): basta con revisar una vez. */
export async function sinViolaciones(page: Page) {
  // Next transmite el <title> después del contenido: se espera a que llegue para no revisar una página a medias.
  await expect(page).toHaveTitle(/\S/);
  // Lo que llega del servidor entra con un fundido corto: a media animación los colores aún no son los finales.
  // Lo que se transmite después puede empezar su fundido más tarde: debe quedar quieta un momento, no solo un instante.
  await page.waitForFunction((quiet) => {
    const page = window as unknown as { movedAt?: number };
    const moving = document.getAnimations().some((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity);
    if (moving || page.movedAt === undefined) page.movedAt = performance.now();
    if (performance.now() - page.movedAt < quiet) return false;
    delete page.movedAt;
    return true;
  }, 250);
  const results = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

export type Alta = {
  nombre: string;
  /** Botón rápido de especie («Gato», «Perro»…). */
  especie: string;
  /** Paso 2: raza y color; sin ellos se omite el paso. */
  aspecto?: (page: Page) => Promise<void>;
  /** Paso 3: rellena el nacimiento. */
  nacimiento?: (page: Page) => Promise<void>;
  /** Paso 3: sexo y esterilización. */
  datos?: (page: Page) => Promise<void>;
  /** Paso 4: señas y microchip; sin ellos se omite el paso. */
  identidad?: (page: Page) => Promise<void>;
};

/** Tamaño de teléfono: ahí «Registrar mascota» va por pasos. */
export const TELEFONO = { width: 412, height: 839 };

/** Toca «Seguir» y espera el siguiente paso. */
export async function seguir(page: Page, paso: number) {
  await page.getByRole("button", { name: "Seguir" }).filter({ visible: true }).click();
  await enPaso(page, paso);
}

export async function enPaso(page: Page, paso: number) {
  await expect(page.getByText(`Paso ${paso} de 5`).filter({ visible: true })).toBeVisible();
}

/** Abre una tarjeta de lo opcional («Sexo», «Señas»…); en computadora y tableta, y siempre al editar. */
export async function abrirTarjeta(page: Page, nombre: string) {
  const tarjeta = page.getByRole("button", { name: new RegExp(`^${nombre}`) }).filter({ visible: true });
  if ((await tarjeta.getAttribute("aria-expanded")) !== "true") await tarjeta.click();
}

/** Omite un paso opcional y espera el siguiente. */
export async function omitir(page: Page, paso: number) {
  await page.getByRole("button", { name: "Omitir", exact: true }).filter({ visible: true }).click();
  await enPaso(page, paso);
}

/**
 * Recorre «Registrar mascota» por pasos, en tamaño de teléfono, sin foto y
 * hasta «¡Listo!», y regresa al tamaño que tenía. Devuelve el identificador.
 */
export async function registrarMascota(page: Page, alta: Alta): Promise<string> {
  const antes = page.viewportSize();
  await page.setViewportSize(TELEFONO);
  await page.goto("/mis-mascotas/nueva");
  await page.getByLabel("Nombre").filter({ visible: true }).fill(alta.nombre);
  await page.getByRole("radio", { name: alta.especie, exact: true }).check();
  await seguir(page, 2);
  if (alta.aspecto) {
    await alta.aspecto(page);
    await seguir(page, 3);
  } else {
    await omitir(page, 3);
  }
  if (alta.nacimiento) await alta.nacimiento(page);
  if (alta.datos) await alta.datos(page);
  await seguir(page, 4);
  if (alta.identidad) {
    await alta.identidad(page);
    await seguir(page, 5);
  } else {
    await omitir(page, 5);
  }
  await page.getByRole("button", { name: "Por ahora no" }).click();
  await expect(page).toHaveURL(/\/mis-mascotas\/[0-9a-f-]{36}\/listo\?aviso=alta$/);
  if (antes) await page.setViewportSize(antes);
  return new URL(page.url()).pathname.split("/")[2]!;
}

/** En la ventana de encuadre: usa la foto tal como llega y espera a que se guarde. */
export async function usarFoto(page: Page) {
  const ventana = page.getByRole("dialog", { name: "Encuadrar foto" });
  await expect(ventana.getByRole("group", { name: "Encuadre de la foto" })).toBeVisible();
  await ventana.getByRole("button", { name: "Usar foto" }).click();
  // Se cierra al terminar de guardar (subir, recortar y volver a leer el perfil); si no se pudo, dice por qué.
  await expect(async () => {
    expect(await ventana.getByRole("alert").allTextContents()).toEqual([]);
    await expect(ventana).toBeHidden({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

/** Agrega una foto desde la pestaña Fotos; con `festejo` («2 años»), dentro de él. */
export async function subirFoto(page: Page, id: string, buffer: Buffer, festejo?: string) {
  await page.goto(`/mis-mascotas/${id}?vista=fotos`);
  await page.waitForLoadState("networkidle");
  if (festejo) {
    await page.getByRole("button", { name: "Festejos" }).click();
    await page.getByRole("button", { name: `Agregar foto de ${festejo}` }).first().click();
  }
  const campo = page.locator(festejo ? '[data-testid="add-photo-sheet"]' : '[data-testid="add-photo-tab"], [data-testid="add-photo-memory"]');
  await campo.first().setInputFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer });
  await usarFoto(page);
  await expect(page.locator("[aria-live]").filter({ hasText: "Foto guardada" })).toBeVisible();
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Nombre del mes como lo muestran las listas: «Junio». */
export function nombreDeMes(mes: number) {
  const nombre = MESES[mes - 1]!;
  return nombre.charAt(0).toUpperCase() + nombre.slice(1);
}

/** Elige una opción en una lista propia (Select): abre el campo y toca la opción. */
export async function elegir(page: Page, etiqueta: string | RegExp, opcion: string) {
  await page.getByLabel(etiqueta, { exact: true }).filter({ visible: true }).click();
  await page.getByRole("listbox").filter({ visible: true }).getByRole("option", { name: opcion, exact: true }).click();
}

/** Elige una fecha (AAAA-MM-DD) con el calendario propio: año, mes y día. */
export async function elegirFecha(page: Page, etiqueta: string | RegExp, fecha: string) {
  const [anio, mes, dia] = fecha.split("-").map(Number) as [number, number, number];
  await page.getByRole("combobox", { name: etiqueta, exact: true }).filter({ visible: true }).click();
  const calendario = page.getByRole("dialog", { name: "Elegir fecha" });
  await expect(calendario).toBeVisible();
  await elegir(page, "Año del calendario", String(anio));
  await elegir(page, "Mes del calendario", nombreDeMes(mes));
  await calendario.getByRole("button", { name: `${dia} de ${MESES[mes - 1]} de ${anio}`, exact: true }).click();
  await expect(calendario).toBeHidden();
}

/**
 * Deja a la vista un cuadro de una ventana de salud («¿Qué día?»…), con su campo
 * para escribir, y lo devuelve. Los principales siempre están abiertos.
 */
export async function parte(donde: Page | Locator, nombre: string) {
  const abierto = donde.locator(`[data-box="${nombre}"]`).filter({ visible: true });
  const inicio = nombre.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pastilla = donde.getByRole("button", { name: new RegExp(`^${inicio}: `) }).filter({ visible: true });
  await expect(abierto.or(pastilla)).toBeVisible();
  const fijo = (await abierto.count()) > 0;
  if (!fijo) {
    if ((await pastilla.getAttribute("aria-expanded")) !== "true") await pastilla.click();
    await expect(pastilla).toHaveAttribute("aria-expanded", "true");
  }
  // «Otra vacuna», «Otro veterinario»: el campo aparece al pedirlo.
  const panel = fijo ? abierto : donde.locator(`[id="${await pastilla.getAttribute("aria-controls")}"]`);
  const otro = panel.locator("button[data-wide]");
  if ((await otro.count()) > 0) await otro.click();
  return fijo ? abierto : pastilla;
}

/** Elige la fecha de una parte de la frase; `campo` es la etiqueta del calendario cuando no es la misma. */
export async function fechaEnFrase(page: Page, nombre: string, fecha: string, campo = nombre) {
  await parte(page, nombre);
  await elegirFecha(page, campo, fecha);
}

/** Escribe la próxima fecha de una vacuna: el campo aparece al pedirlo. */
export async function proximaFecha(page: Page, fecha: string) {
  await page.getByRole("button", { name: /^(Anotar la próxima fecha|Poner otra fecha|Cambiar la fecha)$/ }).filter({ visible: true }).click();
  await elegirFecha(page, /^Próxima fecha/, fecha);
}

/** Toca un interruptor y espera a que el servidor lo guarde: se ve cambiado antes de guardarse. */
export async function cambiar(interruptor: Locator) {
  await interruptor.click();
  await expect(interruptor).toHaveAttribute("aria-busy", "false");
}
