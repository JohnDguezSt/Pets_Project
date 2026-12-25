import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { PDFDocument } from "@cantoo/pdf-lib";
import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Alergias y ficha en PDF (hito 4, PR D) contra Supabase LOCAL. La vista
 * previa se dibuja con las mismas posiciones que el PDF, así que su texto es
 * el del PDF. Crean cuentas con correo: corren solo en escritorio.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

async function comoPersona(correo: string) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.auth.signInWithPassword({ email: correo, password: CONTRASENA });
  expect(error).toBeNull();
  return supabase;
}

async function registrar(supabase: SupabaseClient, animal: string, tipo: string, fecha: string, extra: Record<string, unknown>) {
  const { data, error } = await supabase.rpc("record_health", {
    p_animal_id: animal,
    p_kind: tipo,
    p_occurred_on: fecha,
    p_occurred_precision: "day",
    p_details: {},
    ...extra,
  });
  expect(error).toBeNull();
  return data as string;
}

const hoja = (page: Page) => page.getByRole("img", { name: /Vista previa de la ficha/ });

async function descargar(page: Page) {
  const boton = page.getByRole("button", { name: "Descargar" });
  await expect(boton).toBeEnabled();
  const [archivo] = await Promise.all([page.waitForEvent("download"), boton.click()]);
  return { nombre: archivo.suggestedFilename(), bytes: await readFile(await archivo.path()) };
}

test("alergias en Editar y ficha con lo que se elige", async ({ page }) => {
  // El navegador de pruebas no tiene menú de compartir.
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      document.documentElement.dataset.enviado = data?.files?.map((file) => file.name).join();
    };
  });
  const correo = correoDePrueba("ficha");
  await crearCuentaConfirmada(page, correo);
  const id = await registrarMascota(page, { nombre: "Max", especie: "Perro" });

  // Sin nada registrado: la ficha se puede hacer, y no inventa.
  await page.goto(`/mis-mascotas/${id}?vista=documentos`);
  await page.getByRole("link", { name: /^Ficha para el veterinario/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ficha para el veterinario" })).toBeVisible();
  await expect(hoja(page)).toContainText("Alergias y condicionesSin registrar");
  await expect(hoja(page)).toContainText("Sin vacunas registradas.");
  await expect(hoja(page)).not.toContainText("Ninguna");
  await sinViolaciones(page);

  // Alergias: se escriben en Editar y se ven en el perfil.
  await page.getByRole("link", { name: "Agregarlas" }).click();
  await page.getByLabel(/^Alergias y condiciones/).fill("Alergia a la picadura de pulga.\nDisplasia leve de cadera.");
  await sinViolaciones(page);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Displasia leve de cadera.").filter({ visible: true })).toBeVisible();

  const supabase = await comoPersona(correo);
  await registrar(supabase, id, "vaccine", "2026-03-12", {
    p_details: { vaccine_name: "Rabia", next_due_on: "2027-03-12", administered_by: "Clínica Patitas" },
  });
  const anulada = await registrar(supabase, id, "vaccine", "2026-02-03", { p_details: { vaccine_name: "Parvovirus" } });
  await supabase.rpc("void_health", { p_record_id: anulada, p_reason: "mistake" });
  await registrar(supabase, id, "weight", "2026-03-02", { p_details: { value: 18.4, unit: "kg", method: "vet" } });
  await registrar(supabase, id, "weight", "2026-01-10", { p_details: { value: 17.9, unit: "kg", method: "scale" } });
  await registrar(supabase, id, "note", "2026-12-15", { p_note: "Cojea un poco 🐾 después de correr." });
  const { error } = await supabase.rpc("create_treatment", {
    p_animal_id: id,
    p_input: {
      medication: "Amoxicilina 250 mg",
      dose_amount: 1,
      dose_unit: "tablet",
      instructions: "Con comida",
      prescribed_by: "Dra. Ruiz",
      schedule: "interval",
      interval_hours: 12,
      first_time: "08:00",
      starts_on: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
      duration_days: 7,
      time_zone: "America/Mazatlan",
    },
  });
  expect(error).toBeNull();

  await page.goto(`/mis-mascotas/${id}/ficha`);
  const texto = hoja(page);
  for (const parte of ["Displasia leve de cadera.", "18.4 kg", "17.9 kg", "Amoxicilina 250 mg", "Dra. Ruiz", "Clínica Patitas", "Sin documento", "1 de 1"]) {
    await expect(texto).toContainText(parte);
  }
  await expect(texto).not.toContainText("Parvovirus");
  await expect(texto).not.toContainText(correo);
  // Las notas pueden ser personales: solo si se eligen. Lo que la letra no tiene (emojis) se quita.
  await expect(texto).not.toContainText("Cojea");
  await page.getByRole("checkbox", { name: "Notas recientes" }).check();
  await expect(texto).toContainText("Cojea un poco después de correr.");
  await page.getByRole("checkbox", { name: "Peso" }).uncheck();
  await expect(texto).not.toContainText("18.4 kg");
  // Sin nombre en su cuenta, se escribe aquí.
  await expect(texto).not.toContainText("Responsable");
  await page.getByRole("checkbox", { name: "Mi nombre" }).check();
  await page.getByLabel("Tu nombre").fill("Ana López");
  await expect(texto).toContainText("Responsable: Ana López");
  await sinViolaciones(page);

  const { nombre, bytes } = await descargar(page);
  expect(nombre).toMatch(/^ficha-max-\d{4}-\d{2}-\d{2}\.pdf$/);
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getPage(0).getSize()).toEqual({ width: 612, height: 792 });
  expect([pdf.getTitle(), pdf.getAuthor(), pdf.getCreator()]).toEqual(["Ficha de salud de Max", undefined, undefined]);
  await page.getByRole("button", { name: "Enviar PDF" }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.enviado)).toBe(nombre);
});

test("muchas vacunas siguen en otra hoja; otra cuenta no puede hacer la ficha", async ({ page, browser }) => {
  const correo = correoDePrueba("ficha-larga");
  await crearCuentaConfirmada(page, correo);
  const id = await registrarMascota(page, { nombre: "Maximiliano de Todos los Santos y las Flores del Campo", especie: "Gato" });
  const supabase = await comoPersona(correo);
  for (let mes = 1; mes <= 24; mes += 1) {
    await registrar(supabase, id, "vaccine", `${2024 + Math.floor((mes - 1) / 12)}-${String(((mes - 1) % 12) + 1).padStart(2, "0")}-05`, {
      p_details: { vaccine_name: `Refuerzo ${mes}` },
    });
  }
  // Con foto: la ficha la lleva como JPEG nuevo, sin los metadatos de la original.
  await page.goto(`/mis-mascotas/${id}/foto`);
  await page.getByLabel("Elige una foto").filter({ visible: true }).setInputFiles({
    name: "foto.jpg",
    mimeType: "image/jpeg",
    buffer: await sharp({ create: { width: 900, height: 600, channels: 3, background: "#2f7d5b" } })
      .jpeg()
      .withExif({ IFD0: { Make: "CamaraPrueba" } })
      .toBuffer(),
  });
  await page.getByRole("button", { name: "Guardar foto" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/foto"));

  await page.goto(`/mis-mascotas/${id}/ficha`);
  await expect(page.getByRole("link", { name: /Ver completa, 2 hojas/ })).toBeVisible();
  await expect(hoja(page)).toContainText("1 de 2");
  const { bytes } = await descargar(page);
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
  expect(bytes.toString("latin1")).toContain("/DCTDecode");
  expect(bytes.toString("latin1")).not.toMatch(/CamaraPrueba|Exif/);

  const otra = await (await browser.newContext({ timezoneId: "America/Mazatlan" })).newPage();
  await crearCuentaConfirmada(otra, correoDePrueba("ficha-otra"));
  await otra.goto(`/mis-mascotas/${id}/ficha`);
  await expect(otra.getByRole("heading", { level: 1, name: "No encontramos este animal" })).toBeVisible();
});
