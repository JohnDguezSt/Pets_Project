import { createClient } from "@supabase/supabase-js";
import { expect, type Page, test } from "@playwright/test";
import { CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba } from "./helpers/correo";
import { registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Agenda (hito 3, PR C; maqueta sección 16): Hoy y Próximos, filtro por
 * mascota, Administrada con Deshacer, Omitir, Corregir y «ya registrada»,
 * contra Supabase LOCAL. Crean cuentas con correo: solo en escritorio, pero
 * con pantalla de teléfono para ver las pestañas.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
});

test.use({ timezoneId: "America/Mazatlan" });

/** Fecha civil de hoy en Mazatlán (AAAA-MM-DD). */
const hoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan" }).format(new Date());

async function comoPersona(correo: string) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.auth.signInWithPassword({ email: correo, password: CONTRASENA });
  expect(error).toBeNull();
  return supabase;
}

const tarjeta = (page: Page, texto: string | RegExp) => page.getByRole("listitem").filter({ hasText: texto });

test("hoy, próximos, filtro, administrada, deshacer, omitir, corregir y ya registrada", async ({ page }) => {
  const correo = correoDePrueba("agenda");
  await crearCuentaConfirmada(page, correo);
  const max = await registrarMascota(page, { nombre: "Max", especie: "Perro" });
  const luna = await registrarMascota(page, { nombre: "Luna", especie: "Gato" });

  // Sin tratamientos, la Agenda ya funciona (no «Pronto») y lo dice.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/agenda");
  await expect(page.getByRole("heading", { level: 1, name: "Agenda" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Agenda" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Nada pendiente para hoy.")).toBeVisible();
  // El vacío ayuda: «Registrar» pide primero la mascota y luego qué registrar.
  await page.getByRole("button", { name: "Registrar" }).click();
  const elegir = page.getByRole("dialog", { name: "¿Para qué mascota?" });
  await expect(elegir).toBeVisible();
  await sinViolaciones(page);
  await elegir.getByRole("button", { name: "Luna" }).click();
  const queRegistrar = page.getByRole("dialog", { name: "¿Qué quieres registrar?" });
  await expect(queRegistrar.getByRole("link", { name: /Tratamiento/ })).toHaveAttribute(
    "href",
    `/mis-mascotas/${luna}/registrar/tratamiento`,
  );
  await page.keyboard.press("Escape");
  await expect(queRegistrar).toBeHidden();

  const supabase = await comoPersona(correo);
  const base = { dose_unit: "tablet", starts_on: hoy(), duration_days: 3, time_zone: "America/Mazatlan" };
  const crear = async (animal: string, input: Record<string, unknown>) => {
    const { data, error } = await supabase.rpc("create_treatment", { p_animal_id: animal, p_input: { ...base, ...input } });
    expect(error).toBeNull();
    return data as string;
  };
  await crear(max, { medication: "Amoxicilina", dose_amount: 1, schedule: "interval", interval_hours: 1, first_time: "00:00" });
  const gotas = await crear(luna, {
    medication: "Gotas",
    dose_amount: 3,
    dose_unit: "drops",
    schedule: "times_per_day",
    times: ["00:00"],
  });

  await page.reload();
  await expect(page.getByRole("tab", { name: "Hoy" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("group", { name: "Mostrar mascota" }).getByRole("button", { name: "Todas" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const primera = tarjeta(page, "Amoxicilina · Max").filter({ hasText: "Pendiente desde 0:00" });
  await expect(primera).toBeVisible();
  await sinViolaciones(page);

  // Administrada: un toque, aviso con Deshacer.
  await primera.getByRole("button", { name: "Administrada" }).click();
  await expect(page.getByText("Amoxicilina · Max: administrada.")).toBeVisible();
  await expect(tarjeta(page, "Amoxicilina · Max").filter({ hasText: /Administrada a las/ })).toHaveCount(1);
  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(page.getByText("Listo, la toma vuelve a estar pendiente.")).toBeVisible();
  await expect(tarjeta(page, "Amoxicilina · Max").filter({ hasText: /Administrada a las/ })).toHaveCount(0);

  // Omitir con motivo.
  await primera.getByRole("button", { name: "Omitir" }).click();
  const hoja = page.getByRole("dialog", { name: "Omitir la toma de las 0:00" });
  await expect(hoja).toBeVisible();
  await sinViolaciones(page);
  await hoja.getByRole("radio", { name: "Se me olvidó" }).check();
  await hoja.getByRole("button", { name: "Omitir toma" }).click();
  await expect(hoja).toBeHidden();
  const omitida = tarjeta(page, "Amoxicilina · Max").filter({ hasText: "Omitida: se me olvidó" });
  await expect(omitida).toBeVisible();

  // Corregir: sí la dio, a otra hora. La versión anterior queda guardada.
  await omitida.getByRole("button", { name: "Corregir" }).click();
  const corregir = page.getByRole("dialog", { name: "Corregir la toma de las 0:00" });
  await corregir.getByRole("radio", { name: "La di", exact: true }).check();
  await corregir.getByRole("button", { name: "Guardar corrección" }).click();
  await expect(page.getByText("Toma corregida.")).toBeVisible();
  await expect(tarjeta(page, "Amoxicilina · Max").filter({ hasText: "Administrada a las 0:00" })).toBeVisible();

  // Ya registrada en otro dispositivo: lo dice y no junta registros en silencio.
  const { data: dosis } = await supabase
    .from("treatment_doses")
    .select("id")
    .eq("treatment_id", gotas)
    .order("scheduled_at")
    .limit(1)
    .single();
  expect((await supabase.rpc("mark_dose", { p_dose_id: dosis!.id, p_status: "given" })).error).toBeNull();
  await tarjeta(page, "Gotas · Luna").getByRole("button", { name: "Administrada" }).click();
  const ya = page.getByRole("alertdialog", { name: "Esta toma ya está registrada" });
  await expect(ya).toBeVisible();
  await sinViolaciones(page);
  await ya.getByRole("button", { name: "No, dejarla como estaba" }).click();
  await expect(ya).toBeHidden();

  // Filtro por mascota: se conserva al cambiar a Próximos y queda en la dirección.
  await page.getByRole("button", { name: "Luna", exact: true }).click();
  await expect(tarjeta(page, "Amoxicilina · Max")).toHaveCount(0);
  await expect(tarjeta(page, "Gotas · Luna").first()).toBeVisible();
  await page.getByRole("tab", { name: "Próximos" }).click();
  await expect(page).toHaveURL(new RegExp(`vista=proximos.*mascota=${luna}|mascota=${luna}.*vista=proximos`));
  await expect(page.getByRole("button", { name: "Luna", exact: true })).toHaveAttribute("aria-pressed", "true");
  const manana = page.getByRole("region", { name: /^Mañana/ });
  await expect(manana.getByText("Gotas · Luna")).toBeVisible();
  await expect(manana.getByText("Amoxicilina · Max")).toHaveCount(0);
  await expect(page.getByText(/último día de Gotas/)).toBeVisible();
  await sinViolaciones(page);

  // Escritorio: Hoy y Próximos lado a lado, sin pestañas.
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByRole("tablist", { name: "Agenda" })).toBeHidden();
  await expect(page.getByRole("heading", { level: 2, name: "Hoy" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Próximos" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Amoxicilina · Max/ })).toBeVisible();
  await sinViolaciones(page);

  // Inicio: «Próximos cuidados» empieza por las tomas pendientes de hoy y lleva a la Agenda.
  await page.goto("/");
  const cuidados = page.getByRole("region", { name: "Próximos cuidados" });
  await expect(cuidados.getByRole("link", { name: /Amoxicilina · Max.*Pendiente desde/ }).first()).toBeVisible();
  await expect(cuidados.getByRole("listitem")).toHaveCount(2);
  await cuidados.getByRole("link", { name: "Ver agenda" }).click();
  await expect(page).toHaveURL(/\/agenda$/);
});
