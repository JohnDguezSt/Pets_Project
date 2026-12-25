import { expect, test, type Page } from "@playwright/test";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/*
 * Raza, señas particulares y microchip contra Supabase LOCAL. Crean cuentas con
 * correo, así que corren solo en el proyecto de escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const campo = (page: Page, nombre: string | RegExp) => page.getByLabel(nombre).filter({ visible: true });
const raza = (page: Page) => page.getByRole("combobox", { name: /^Raza/ });
const microchip = (page: Page) => campo(page, /^Número de microchip/);

test("alta con raza, señas y microchip: se ven en el perfil y se copian", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await crearCuentaConfirmada(page, correoDePrueba("identidad"));
  await page.setViewportSize(TELEFONO);
  await page.goto("/mis-mascotas/nueva");
  await page.getByRole("button", { name: "Empezar" }).click();
  await campo(page, "Nombre").fill("Luna");

  // La pregunta depende de la especie.
  await expect(campo(page, /^(Raza|Variedad)/)).toHaveCount(0);
  await page.getByRole("radio", { name: "Otro animal" }).check();
  await expect(campo(page, /^(Raza|Variedad)/)).toHaveCount(0);
  await page.getByRole("radio", { name: "Ave", exact: true }).check();
  await campo(page, /^Variedad/).fill("Amarillo");
  await page.getByRole("radio", { name: "Perro", exact: true }).check();
  await expect(raza(page)).toHaveValue("");

  // Todas las razas del catálogo se encuentran escribiendo una parte de su nombre.
  await raza(page).fill("malamute");
  await expect(page.getByRole("option", { name: "Alaskan malamute" })).toBeVisible();

  // Enter elige la sugerencia resaltada sin cambiar de paso.
  await raza(page).fill("labrador");
  await raza(page).press("ArrowDown");
  await raza(page).press("Enter");
  await expect(raza(page)).toHaveValue("Labrador retriever");
  await expect(page.getByText("Paso 1 de 5").filter({ visible: true })).toBeVisible();
  await sinViolaciones(page);

  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Omitir este paso" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Paso 4 de 5 · Señas y microchip (opcional)").filter({ visible: true })).toBeFocused();
  await campo(page, /^Señas particulares/).fill("Mancha blanca\nOreja doblada");
  await expect(page.getByText("27/300").filter({ visible: true })).toBeVisible();
  await sinViolaciones(page);

  // Número incompleto: se explica y lo escrito sigue ahí.
  await microchip(page).fill("123");
  await page.getByRole("button", { name: "Guardar y seguir" }).click();
  await expect(microchip(page)).toBeFocused();
  await expect(microchip(page)).toHaveAccessibleDescription(/son 15 dígitos, o 9 o 10 caracteres/);
  await expect(campo(page, /^Señas particulares/)).toHaveValue("Mancha blanca\nOreja doblada");
  await expect(page.getByText("27/300").filter({ visible: true })).toBeVisible();
  await sinViolaciones(page);

  await microchip(page).fill("900-000000123456");
  await microchip(page).blur();
  await expect(microchip(page)).toHaveValue("900 0000 0012 3456");
  await page.getByRole("button", { name: "Guardar y seguir" }).click();
  await expect(page).toHaveURL(/\/foto\?alta=1$/);

  const id = new URL(page.url()).pathname.split("/")[2]!;
  await page.goto(`/mis-mascotas/${id}`);
  const datos = page.getByRole("region", { name: "Datos básicos" });
  await expect(page.getByText("Labrador retriever", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Señas y microchip" }).click();
  await expect(datos).toContainText("900 0000 0012 3456");
  await expect(datos).toContainText("Oreja doblada");
  await page.getByRole("button", { name: "Copiar número de microchip" }).click();
  await expect(datos.getByRole("status")).toHaveText("Copiado");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("900000000123456");
  await sinViolaciones(page);

  // Mis mascotas: sobre la foto solo nombre y edad; la raza, en la lista.
  await page.goto("/mis-mascotas");
  const tarjeta = page.getByRole("list", { name: "Tus animales" }).getByRole("listitem").filter({ hasText: "Luna" });
  await expect(tarjeta).toBeVisible();
  await expect(tarjeta.getByText("Labrador retriever")).toHaveCount(0);
  await page.getByRole("button", { name: "Lista" }).click();
  await expect(tarjeta.getByText("Labrador retriever")).toBeVisible();
  await sinViolaciones(page);
});

test("omitir el paso guarda sin señas ni microchip; después se agregan desde el perfil", async ({ page }) => {
  await crearCuentaConfirmada(page, correoDePrueba("identidad-omitir"));
  await page.setViewportSize(TELEFONO);
  await page.goto("/mis-mascotas/nueva");
  await page.getByRole("button", { name: "Empezar" }).click();
  await campo(page, "Nombre").fill("Kira");
  await page.getByRole("radio", { name: "Gato", exact: true }).check();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Omitir este paso" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await microchip(page).fill("123");
  await page.getByRole("button", { name: "Omitir este paso" }).click();
  await expect(page).toHaveURL(/\/foto\?alta=1$/);

  const id = new URL(page.url()).pathname.split("/")[2]!;
  await page.goto(`/mis-mascotas/${id}`);
  // No suman al aviso de datos pendientes.
  await expect(page.getByText("Falta: nacimiento, sexo y esterilización.").filter({ visible: true })).toBeVisible();
  await page.getByRole("link", { name: /Agregar señas o microchip/ }).click();
  await raza(page).fill("Mezcla de casa");
  await microchip(page).fill("ab12cd34e");
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  const datos = page.getByRole("region", { name: "Datos básicos" });
  await expect(page.getByRole("main").getByText("Mezcla de casa", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(datos).toContainText("AB12CD34E");

  // Vaciar los datos los quita.
  await page.goto(`/mis-mascotas/${id}/editar`);
  await expect(raza(page)).toHaveValue("Mezcla de casa");
  await raza(page).fill("");
  await microchip(page).fill("");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("link", { name: /Agregar señas o microchip/ })).toBeVisible();
});

test("microchip repetido: avisa entre mis mascotas y deja guardar; de otra cuenta no dice nada", async ({ browser }) => {
  const numero = "900000000999888";
  const conChip = async (page: Page) => microchip(page).fill(numero);

  const contextoA = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const a = await contextoA.newPage();
  await crearCuentaConfirmada(a, correoDePrueba("chip-a"));
  const id = await registrarMascota(a, { nombre: "Max", especie: "Perro", identidad: conChip });

  // Editar el mismo animal no lo compara consigo mismo.
  await a.goto(`/mis-mascotas/${id}/editar`);
  await a.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(a).toHaveURL(/\?aviso=guardado$/);

  const otra = await registrarMascota(a, { nombre: "Nina", especie: "Perro" });
  await a.goto(`/mis-mascotas/${otra}/editar`);
  await conChip(a);
  await a.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(a.getByText(/Max ya tiene este número/)).toBeVisible();
  await expect(microchip(a)).toHaveValue(/900 ?0000 ?0099 ?9888/);
  await sinViolaciones(a);
  await a.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(a).toHaveURL(/\?aviso=guardado$/);

  // Otra cuenta registra el mismo número sin que se le revele nada.
  const contextoB = await browser.newContext({ timezoneId: "America/Mazatlan" });
  const b = await contextoB.newPage();
  await crearCuentaConfirmada(b, correoDePrueba("chip-b"));
  await registrarMascota(b, { nombre: "Toby", especie: "Perro", identidad: conChip });

  await contextoA.close();
  await contextoB.close();
});
