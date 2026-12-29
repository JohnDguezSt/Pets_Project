import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { lifeSpan } from "../../src/domain/animals/remembrance";
import { byName, byYear, type Remembered } from "../../src/features/farewell/past";
import { correoDePrueba } from "./helpers/correo";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { sinViolaciones } from "./helpers/mascotas";

/*
 * «Recuerdos»: la repisa y la pared de adoptados, con pocas y con muchas,
 * contra Supabase LOCAL. Los animales se crean con la sesión de la persona, no con permisos
 * de administración.
 */
const TELEFONO = { width: 390, height: 844 };
const ESCRITORIO = { width: 1440, height: 900 };

type Alta = { nombre: string; nacio?: string; fallecio?: string; palabras?: string; velas?: number; flores?: string; encendidas?: boolean; adoptada?: boolean };

async function sembrar(correo: string, altas: readonly Alta[]) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const bien = <T>({ data, error }: { data: T; error: unknown }) => {
    expect(error).toBeNull();
    return data;
  };
  expect((await supabase.auth.signInWithPassword({ email: correo, password: CONTRASENA })).error).toBeNull();
  const perro = bien(await supabase.from("taxa").select("id").eq("slug", "perro").single())!.id;
  for (const alta of altas) {
    const id = bien(
      await supabase.rpc("create_animal", { p_name: alta.nombre, p_taxon_id: perro, p_birth_date: alta.nacio, p_birth_date_precision: alta.nacio && "year" }),
    );
    if (alta.adoptada) {
      bien(await supabase.rpc("archive_animal", { p_animal_id: id }));
      continue;
    }
    bien(
      await supabase.rpc("farewell_animal", {
        p_animal_id: id,
        p_deceased_on: alta.fallecio,
        p_deceased_precision: alta.fallecio && "year",
        p_words: alta.palabras,
      }),
    );
    if (alta.velas === undefined) continue;
    bien(await supabase.rpc("set_altar", { p_animal_id: id, p_candles: alta.velas, p_flowers: alta.flores ?? null, p_toys: [], p_details: [] }));
    if (alta.encendidas) bien(await supabase.rpc("light_altar_candles", { p_animal_id: id }));
  }
}

const sinDesborde = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
const velas = (page: Page) => page.locator("main svg[viewBox^='-29']").filter({ visible: true });
const floreros = (page: Page) => page.locator("main svg[viewBox^='-56']").filter({ visible: true });
const enlace = (page: Page, nombre: string) => page.getByRole("link", { name: nombre, exact: true }).filter({ visible: true });
const boton = (page: Page, nombre: string) => page.getByRole("button", { name: nombre, exact: true }).filter({ visible: true });

test("buscar sin acentos, ordenar por año y cuánto vivió", () => {
  const pet = (name: string, year: string | null) => ({ name, year }) as Remembered;
  const todos = [pet("Mía", "2024"), pet("Max", null), pet("Tomás", "2026"), pet("Mimí", "2024")];
  expect(byName(todos, " mi ").map((item) => item.name)).toEqual(["Mía", "Mimí"]);
  expect(byYear(todos).map(({ year, items }) => [year, items.length])).toEqual([
    ["2026", 1],
    ["2024", 2],
    [null, 1],
  ]);
  const dia = (date: string) => ({ date, precision: "day" as const });
  expect(lifeSpan(dia("2012-05-10"), dia("2025-05-09"))).toMatchObject({ kind: "years", years: 12, approximate: false });
  expect(lifeSpan({ date: "2012-01-01", precision: "year" }, dia("2025-05-09"))).toMatchObject({ years: 13, approximate: true });
  expect(lifeSpan({ date: null, precision: null }, dia("2025-05-09"))).toEqual({ kind: "unknown" });
});

test.describe("con cuenta", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
  });

  test("pocas: una repisa; las velas solo son de quien tiene altar", async ({ page }) => {
    await page.setViewportSize(ESCRITORIO);
    const correo = correoDePrueba("repisa");
    await crearCuentaConfirmada(page, correo);
    await page.goto("/mis-mascotas/anteriores");
    await expect(enlace(page, "Guardar un recuerdo")).toHaveAttribute("href", "/mis-mascotas/anteriores/agregar");
    await sinViolaciones(page);

    await sembrar(correo, [
      { nombre: "Rocky", nacio: "2012-01-01", fallecio: "2025-01-01", palabras: "El mejor compañero de caminatas.", velas: 4, flores: "girasol", encendidas: true },
      { nombre: "Toby", nacio: "2009-01-01", fallecio: "2022-01-01" },
      { nombre: "Kiwi", adoptada: true },
    ]);
    await page.reload();
    const repisa = page.getByRole("list", { name: "En tu recuerdo" });
    await expect(repisa.getByRole("link")).toHaveText(["Rocky", "Toby", "Agregar a alguien más"]);
    await expect(page.getByText("El mejor compañero de caminatas.").filter({ visible: true })).toBeVisible();
    await expect(velas(page)).toHaveCount(4);
    await expect(floreros(page)).toHaveCount(2);
    // Quien fue adoptado va en su propia pared, no entre los recuerdos.
    await expect(boton(page, "Adoptados · 1")).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText("Kiwi").filter({ visible: true })).toHaveCount(0);
    await sinViolaciones(page);
    await sinDesborde(page);

    // En el teléfono, cada quien en su repisa, también con todas sus velas y sus flores.
    await page.setViewportSize(TELEFONO);
    await expect(velas(page)).toHaveCount(4);
    await expect(floreros(page)).toHaveCount(2);
    await sinViolaciones(page);
    await sinDesborde(page);
    // Tocar el marco, no solo el nombre, abre su recuerdo.
    await repisa.getByRole("listitem").first().click({ position: { x: 80, y: 60 } });
    await expect(page.getByRole("heading", { name: "Rocky" }).filter({ visible: true })).toBeVisible();
  });

  test("muchas: por año y con buscador", async ({ page }) => {
    const correo = correoDePrueba("repisa-muchas");
    await crearCuentaConfirmada(page, correo);
    const nombres = ["Rocky", "Toby", "Canela", "Max", "Mía", "Simba", "Lola", "Coco", "Bruno", "Nina", "Thor", "Zeus", "Kika", "Duke"];
    await sembrar(correo, [
      ...nombres.map((nombre, index) => ({ nombre, nacio: "2012-01-01", fallecio: index < 7 ? "2026-01-01" : index < 12 ? "2024-01-01" : undefined })),
    ]);
    await page.setViewportSize(TELEFONO);
    await page.goto("/mis-mascotas/anteriores");
    await expect(page.getByRole("heading", { level: 2 }).filter({ visible: true })).toHaveText(["2026", "2024", "Sin fecha"]);
    await sinViolaciones(page);
    await sinDesborde(page);

    await boton(page, "Sin fecha").click();
    await expect(enlace(page, "Duke")).toBeInViewport();

    const buscador = page.getByRole("searchbox", { name: "Buscar por nombre" }).filter({ visible: true });
    await buscador.fill("mia");
    await expect(page.getByRole("listitem").getByRole("link", { name: "Mía" })).toBeVisible();
    await expect(enlace(page, "Rocky")).toHaveCount(0);
    await buscador.fill("Pelusa");
    await expect(page.getByText("No encontramos a nadie con ese nombre.").filter({ visible: true })).toBeVisible();
    await buscador.fill("");
    await boton(page, "Todos").click();
    await expect(enlace(page, "Rocky")).toBeVisible();

    await page.setViewportSize(ESCRITORIO);
    await sinDesborde(page);
    await sinViolaciones(page);
  });

  test("adoptados: vacía, una, pocas y muchas; se ve su ficha o vuelve", async ({ page }) => {
    test.slow();
    const correo = correoDePrueba("adoptados");
    await crearCuentaConfirmada(page, correo);
    await page.setViewportSize(ESCRITORIO);
    await page.goto("/mis-mascotas/anteriores");
    await boton(page, "Adoptados · 0").click();
    await expect(enlace(page, "Ir a Mis mascotas")).toHaveAttribute("href", "/mis-mascotas");
    await sinViolaciones(page);

    // Sin nadie en la repisa, se abre directo en los adoptados.
    await sembrar(correo, [{ nombre: "Kiwi", adoptada: true }]);
    await page.goto("/mis-mascotas/anteriores");
    await expect(boton(page, "Adoptados · 1")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("region", { name: "Adoptados" }).getByRole("img", { name: /^Adoptad[oa]$/ })).toHaveCount(1);
    await expect(boton(page, "Volvió conmigo: Kiwi")).toBeVisible();
    await expect(page.getByText(/^En su nuevo hogar desde el /).filter({ visible: true })).toBeVisible();
    await sinViolaciones(page);
    await sinDesborde(page);

    await sembrar(correo, [
      { nombre: "Bolt", adoptada: true },
      { nombre: "Rocky", fallecio: "2025-01-01" },
    ]);
    await page.goto("/mis-mascotas/anteriores");
    await expect(boton(page, "En tu recuerdo · 1")).toHaveAttribute("aria-pressed", "true");
    await boton(page, "Adoptados · 2").click();
    for (const pantalla of [TELEFONO, ESCRITORIO]) {
      await page.setViewportSize(pantalla);
      await sinViolaciones(page);
      await sinDesborde(page);
    }
    // Tocar su foto abre la ventana con su ficha y «Volvió conmigo».
    await page.getByRole("button", { name: /Kiwi/ }).click();
    await sinViolaciones(page);
    await boton(page, "Volvió conmigo: Kiwi").click();
    await expect(page.getByText("Kiwi volvió a Mis mascotas").filter({ visible: true })).toBeVisible();

    await sembrar(correo, ["Nala", "Thor", "Lola", "Coco", "Bruno", "Nina", "Zeus", "Kika", "Duke"].map((nombre) => ({ nombre, adoptada: true })));
    await page.goto("/mis-mascotas/anteriores?ver=adoptados");
    await expect(page.getByRole("heading", { level: 2 }).filter({ visible: true })).toHaveText([/^\d{4}$/]);
    await sinViolaciones(page);
    await page.setViewportSize(TELEFONO);
    await sinDesborde(page);
    await sinViolaciones(page);
    await page.getByRole("searchbox", { name: "Buscar por nombre" }).filter({ visible: true }).fill("nala");
    await expect(page.getByRole("button", { name: /Thor/ })).toHaveCount(0);
    await page.getByRole("button", { name: /Nala/ }).click();
    await enlace(page, "Ver su ficha").click();
    await expect(page.getByText("Nala fue adoptado y está en su nuevo hogar").filter({ visible: true })).toBeVisible();
    await enlace(page, "Volver a Recuerdos").click();
    await expect(boton(page, "Adoptados · 10")).toHaveAttribute("aria-pressed", "true");
  });
});
