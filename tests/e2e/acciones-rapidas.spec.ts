import { expect, test } from "@playwright/test";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { registrarMascota, sinViolaciones } from "./helpers/mascotas";

test("Inicio: las acciones rápidas llevan a cada formulario de la mascota elegida", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("acciones"));
  const tarjeta = page.getByRole("region", { name: "Registro rápido" });

  // Sin mascotas: explica el primer paso y lleva a registrarla.
  await page.goto("/");
  await tarjeta.getByRole("button", { name: "Vacuna" }).click();
  const primero = page.getByRole("dialog", { name: "Primero, tu mascota" });
  await expect(primero).toContainText("Después podrás usar «Vacuna» desde aquí.");
  await sinViolaciones(page);
  await primero.getByRole("link", { name: "Registrar mascota" }).click();
  await expect(page).toHaveURL(/\/mis-mascotas\/nueva$/);

  // Con una sola, cada acción abre directo su pantalla.
  const max = await registrarMascota(page, { nombre: "Max", especie: "Perro" });
  await page.goto("/");
  await expect(tarjeta.getByRole("link")).toHaveText(["Cita", "Vacuna", "Tratamiento", "Peso", "Comida", "Rutina", "Diario", "Documento"]);
  const rutas = {
    Cita: "registrar/cita",
    Vacuna: "registrar/vacuna",
    Tratamiento: "registrar/tratamiento",
    Peso: "registrar/peso",
    Diario: "diario",
    Documento: "documentos/nuevo",
  };
  for (const [nombre, ruta] of Object.entries(rutas)) {
    await page.goto("/");
    await tarjeta.getByRole("link", { name: nombre }).click();
    await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${max}/${ruta}(\\?anotar=1)?$`));
    await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
  }

  // Con varias, primero se elige para cuál; Esc cierra y el foco vuelve al botón.
  const luna = await registrarMascota(page, { nombre: "Luna", especie: "Gato" });
  await page.goto("/");
  const peso = tarjeta.getByRole("button", { name: "Peso" });
  await expect(peso).toBeVisible();
  await sinViolaciones(page);
  // Al presionarlo se aplasta solo su cara: el botón mide lo mismo y vuelve al soltar.
  await peso.scrollIntoViewIfNeeded();
  const antes = await peso.boundingBox();
  await peso.dispatchEvent("pointerdown");
  await expect(peso).toHaveAttribute("data-down", "");
  expect(await peso.boundingBox()).toEqual(antes);
  await peso.dispatchEvent("pointerup");
  await expect(peso).not.toHaveAttribute("data-down");
  await peso.click();
  const hoja = page.getByRole("dialog", { name: "¿Para qué mascota?" });
  await expect(hoja).toContainText("Registrar peso");
  await expect(hoja.getByRole("link")).toHaveCount(2);
  // Las esquinas redondas no recortan la primera línea («egistrar peso»): empieza más adentro que la curva a esa altura.
  const sobra = await hoja.getByText("Registrar peso").evaluate((texto) => {
    let caja = texto.parentElement;
    while (caja && getComputedStyle(caja).overflowY !== "auto") caja = caja.parentElement;
    if (!caja) return -1;
    const [a, b] = [texto.getBoundingClientRect(), caja.getBoundingClientRect()];
    const radio = parseFloat(getComputedStyle(caja).borderTopLeftRadius);
    const falta = Math.max(0, radio - (a.top - b.top));
    return a.left - b.left - (radio - Math.sqrt(radio ** 2 - falta ** 2));
  });
  expect(sobra).toBeGreaterThan(0);
  await sinViolaciones(page);
  await page.keyboard.press("Escape");
  await expect(hoja).toBeHidden();
  await expect(peso).toBeFocused();
  await peso.click();
  await hoja.getByRole("link", { name: "Luna" }).click();
  await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${luna}/registrar/peso$`));
});
