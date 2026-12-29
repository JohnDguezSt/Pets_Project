import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { correoDePrueba } from "./helpers/correo";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { registrarMascota, sinViolaciones, TELEFONO } from "./helpers/mascotas";

/* Lo que viene, en el perfil: los mismos avisos de Inicio, solo los de esa mascota. Contra Supabase LOCAL. */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

const hoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan" }).format(new Date());
const dentroDe = (dias: number) => new Date(Date.parse(hoy()) + dias * 86_400_000).toISOString().slice(0, 10);

const sigue = (page: Page) => page.getByRole("region", { name: "Lo que sigue" });
const fila = (page: Page, texto: string) => page.getByRole("tabpanel", { name: "Resumen" }).getByRole("listitem").filter({ hasText: texto });

async function preparar(page: Page, prefijo: string) {
  const correo = correoDePrueba(prefijo);
  await crearCuentaConfirmada(page, correo);
  const thor = await registrarMascota(page, { nombre: "Thor", especie: "Perro" });
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  expect((await supabase.auth.signInWithPassword({ email: correo, password: CONTRASENA })).error).toBeNull();
  const vacuna = async (animal: string, nombre: string, proxima: string | null, puesta = -300, incluye?: string[]) =>
    expect(
      (
        await supabase.rpc("record_health", {
          p_animal_id: animal,
          p_kind: "vaccine",
          p_occurred_on: dentroDe(puesta),
          p_occurred_precision: "day",
          p_details: { vaccine_name: nombre, next_due_on: proxima, ...(incluye ? { components: incluye } : {}) },
        })
      ).error,
    ).toBeNull();
  return { thor, supabase, vacuna };
}

test("una toma atrasada avisa en el perfil, y al marcarla sigue lo demás", async ({ page }) => {
  const { thor, supabase, vacuna } = await preparar(page, "perfil-toma");
  // Ya toca a cualquier hora del día en que corra la prueba.
  const { error } = await supabase.rpc("create_treatment", {
    p_animal_id: thor,
    p_input: { medication: "Amoxicilina", schedule: "times_per_day", times: ["00:00"], dose_unit: "tablet", dose_amount: 1, starts_on: hoy(), duration_days: 1, time_zone: "America/Mazatlan" },
  });
  expect(error).toBeNull();
  await vacuna(thor, "Rabia", dentroDe(-3));
  const nala = await registrarMascota(page, { nombre: "Nala", especie: "Perro" });
  await vacuna(nala, "Giardia", dentroDe(-9));

  await page.goto(`/mis-mascotas/${thor}`);
  await expect(sigue(page)).toContainText("Ya es hora");
  await expect(sigue(page)).toContainText("Amoxicilina");
  // La vacuna con fecha pasada no se pierde, y se dice con palabras. Lo de Nala no aparece.
  await expect(fila(page, "Rabia").first()).toContainText("Atrasada 3 días");
  await expect(page.getByText("Giardia")).toHaveCount(0);
  await sinViolaciones(page);

  // En el teléfono la foto va de orilla a orilla, también en pantallas bajas (con las barras del navegador).
  for (const [width, height] of [[360, 560], [411, 711], [430, 932], [690, 600]] as const) {
    await page.setViewportSize({ width, height });
    const foto = page.getByRole("heading", { level: 1, name: "Thor" }).locator("xpath=../../*[1]");
    await expect.poll(async () => (await foto.boundingBox())!).toMatchObject({ x: 0, width });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }

  await page.setViewportSize(TELEFONO);
  await expect(sigue(page)).toBeInViewport();
  await sigue(page).getByRole("button", { name: "Marcar como dada" }).click();
  await expect(sigue(page)).toContainText("Rabia");
  await expect(page.getByRole("button", { name: "Deshacer" })).toBeVisible();
});

test("sin nada pendiente, dice que está al día y ofrece agregar", async ({ page }) => {
  const { thor, vacuna } = await preparar(page, "perfil-al-dia");
  await page.goto(`/mis-mascotas/${thor}`);
  await expect(page.getByRole("main")).toContainText("Su primer cuidado");
  await vacuna(thor, "Rabia", null, -1);
  await page.reload();
  await expect(page.getByRole("main")).toContainText("Todo al día");
  await expect(page.getByRole("button", { name: "Agregar cuidado" })).toBeVisible();
  await sinViolaciones(page);

  // Una combinada reemplaza la fecha de la suelta que incluye: no queda como atrasada.
  await vacuna(thor, "Moquillo", dentroDe(-3), -368);
  await page.reload();
  await expect(sigue(page)).toContainText("Moquillo");
  await vacuna(thor, "Múltiple", dentroDe(360), -5, ["distemper"]);
  await page.reload();
  // Solo «Lo que sigue»: su Historial, en la pestaña que aún no se ve, sí la conserva.
  await expect(sigue(page)).toContainText("Múltiple");
  await expect(sigue(page)).not.toContainText("Moquillo");
});

test("al cambiar de pestaña, el menú queda encima de lo que entra y sale", async ({ page }) => {
  const { thor } = await preparar(page, "perfil-menu");
  // Se anota la capa del menú en cuanto el navegador arma el cambio.
  await page.addInitScript(() => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (...args) => {
      const transition = start(...args);
      void transition.ready.then(() => {
        document.documentElement.dataset.menuLayer = getComputedStyle(document.documentElement, "::view-transition-group(menu)").zIndex;
      });
      return transition;
    };
  });
  await page.setViewportSize(TELEFONO);
  await page.goto(`/mis-mascotas/${thor}`);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => delete document.documentElement.dataset.menuLayer);
  await page.getByRole("tab", { name: "Salud" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-menu-layer", /^[1-9]\d*$/);
});
