import { expect, type Page, test } from "@playwright/test";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { registrarMascota } from "./helpers/mascotas";

/*
 * La interfaz llega antes que los datos (maqueta, sección 12): el HTML trae
 * primero la estructura y los esqueletos, y después lo que viene de la cuenta.
 * Se revisa el HTML tal como lo manda el servidor, en orden.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

/** HTML de la página con la sesión de `page`, tal como llega (sin ejecutar JavaScript). */
async function html(page: Page, path: string) {
  const respuesta = await page.request.get(path);
  expect(respuesta.ok()).toBe(true);
  return respuesta.text();
}

/** `antes` aparece en el HTML antes que `despues`. */
function enOrden(texto: string, antes: string, despues: string) {
  const a = texto.indexOf(antes);
  const b = texto.indexOf(despues);
  expect(a, `falta «${antes}»`).toBeGreaterThanOrEqual(0);
  expect(b, `falta «${despues}»`).toBeGreaterThanOrEqual(0);
  expect(a, `«${antes}» debería llegar antes que «${despues}»`).toBeLessThan(b);
}

test("las pantallas principales muestran la estructura y el esqueleto antes que los datos", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("carga"));
  const id = await registrarMascota(page, { nombre: "Canela", especie: "Perro" });

  const lista = await html(page, "/mis-mascotas");
  enOrden(lista, "Registrar mascota", "Cargando tus mascotas");
  enOrden(lista, "Cargando tus mascotas", "Canela");

  const inicio = await html(page, "/");
  enOrden(inicio, "Porque ellos hacen la vida mejor", "Cargando tus mascotas");
  enOrden(inicio, "Cargando tus mascotas", "Canela");

  const perfil = await html(page, `/mis-mascotas/${id}`);
  enOrden(perfil, "Próximamente", "Canela");
  enOrden(perfil, "Cargando el perfil", "Canela");

  // Al terminar de cargar no queda ningún aviso de carga.
  await page.goto("/mis-mascotas");
  await expect(page.getByRole("link", { name: /Canela/ })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Cargando" })).toHaveCount(0);
});

test("sin sesión, Inicio es la bienvenida", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Cuida, organiza y disfruta de tus mascotas" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});
