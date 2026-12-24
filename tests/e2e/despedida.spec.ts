import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { anniversaryToday, lifeYears } from "../../src/domain/animals/remembrance";
import { candlesLit, parseAltar } from "../../src/domain/animals/altar";
import { correoDePrueba } from "./helpers/correo";
import { crearCuentaConfirmada } from "./helpers/cuentas";
import { cambiar, elegir, elegirFecha, registrarMascota, sinViolaciones } from "./helpers/mascotas";

/*
 * Despedir, archivar, deshacer y el altar, contra Supabase LOCAL. Crean
 * cuentas con correo: corren solo en el proyecto de escritorio.
 */
test.use({ timezoneId: "America/Mazatlan" });

const hoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan" }).format(new Date());
/** El mismo día, años atrás (un 29 de febrero pasa al 28). */
const hace = (anios: number) => {
  const dia = `${Number(hoy().slice(0, 4)) - anios}${hoy().slice(4)}`;
  return dia.endsWith("02-29") ? dia.replace("02-29", "02-28") : dia;
};
const visible = (page: Page, texto: string | RegExp) => page.getByText(texto).filter({ visible: true });
const boton = (page: Page, nombre: string) => page.getByRole("button", { name: nombre, exact: true }).filter({ visible: true });
const enlace = (page: Page, nombre: string | RegExp) => page.getByRole("link", { name: nombre }).filter({ visible: true });

const nacio2015 = async (page: Page) => {
  await page.getByRole("radio", { name: "El mes y el año" }).check();
  await elegir(page, "Mes", "Marzo");
  await page.getByLabel("Año", { exact: true }).filter({ visible: true }).fill("2015");
};

async function abrirOpciones(page: Page, id: string) {
  await page.goto(`/mis-mascotas/${id}/editar`);
  await page.waitForLoadState("networkidle");
  // En escritorio el acceso va bajo la tarjeta de la mascota.
  await page.getByRole("button", { name: /ya no está contigo\?$/ }).filter({ visible: true }).click();
}

test.describe("reglas", () => {
  test("años de vida, aniversario y velas", () => {
    expect(lifeYears("2015-03-01", "2026-12-20")).toBe("2015 – 2026");
    expect(lifeYears("2026-01-01", "2026-12-20")).toBe("2026");
    expect(lifeYears(null, null)).toBeNull();
    const dia = (year: number, month: number, day: number) => ({ year, month, day });
    expect(anniversaryToday(dia(2024, 2, 29), dia(2026, 2, 28))).toBe(2);
    expect(anniversaryToday(dia(2024, 2, 29), dia(2026, 3, 1))).toBeNull();
    expect(anniversaryToday(dia(2026, 12, 20), dia(2026, 12, 20))).toBeNull();
    const ahora = new Date("2026-12-23T20:00:00Z");
    expect(candlesLit("2026-12-22T20:00:01Z", ahora)).toBe(true);
    expect(candlesLit("2026-12-22T19:59:59Z", ahora)).toBe(false);
    expect(candlesLit(null, ahora)).toBe(false);
    expect(parseAltar({ candles: 3, flowers: null, toys: [], details: [] })).toBeNull();
    expect(parseAltar({ candles: 2, flowers: null, toys: ["pelota", "hueso", "raton", "cuerda"], details: [] })).toBeNull();
  });
});

test.describe("recorridos", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio", "Recorridos con cuenta: solo en escritorio.");
  });

  test("despedir: guarda su recuerdo, sale de la lista, se corrige y se deshace", async ({ page, browser }) => {
    await crearCuentaConfirmada(page, correoDePrueba("despedir"));
    const id = await registrarMascota(page, { nombre: "Max", especie: "Perro", nacimiento: nacio2015 });

    await abrirOpciones(page, id);
    await expect(page.getByRole("dialog", { name: "¿Qué pasó con Max?" })).toBeVisible();
    await sinViolaciones(page);
    await enlace(page, /Falleció/).click();
    await expect(page.getByRole("heading", { level: 1, name: "Despedir a Max" })).toBeVisible();
    await sinViolaciones(page);

    // Un año anterior a su nacimiento no se acepta, y lo escrito no se pierde.
    await page.getByLabel(/Unas palabras para recordarlo/).filter({ visible: true }).fill("El mejor compañero.\nTe extrañamos.");
    await page.getByRole("radio", { name: "Año" }).check();
    await page.getByLabel("Año", { exact: true }).filter({ visible: true }).last().fill("2014");
    await boton(page, "Guardar").click();
    await expect(visible(page, /Revisa la fecha/)).toBeVisible();
    await expect(page.getByLabel(/Unas palabras/).filter({ visible: true })).toHaveValue("El mejor compañero.\nTe extrañamos.");
    await page.getByRole("radio", { name: "Día" }).check();
    await elegirFecha(page, "Fecha", hoy());
    await boton(page, "Guardar").click();

    await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}$`));
    await expect(visible(page, `2015 – ${hoy().slice(0, 4)}`)).toBeVisible();
    await expect(visible(page, /El mejor compañero/)).toBeVisible();
    await expect(visible(page, "Marzo de 2015")).toBeVisible();
    // Ya no se registra ni hay publicidad.
    await expect(boton(page, "Registrar")).toHaveCount(0);
    await expect(visible(page, /Anúnciate/)).toHaveCount(0);
    await sinViolaciones(page);
    await page.getByRole("tab", { name: "Salud" }).click();
    await expect(visible(page, "Activos ahora")).toHaveCount(0);

    // Lo que solo es de una mascota activa ya no se abre.
    for (const ruta of ["editar", "registrar/peso", "registrar/tratamiento", "ficha"]) {
      await page.goto(`/mis-mascotas/${id}/${ruta}`);
      await expect(page.locator("main form").filter({ visible: true })).toHaveCount(0);
    }

    await page.goto("/mis-mascotas");
    await expect(visible(page, "Aún no tienes mascotas")).toBeVisible();
    await enlace(page, "Recuerdos (1)").click();
    await expect(page.getByRole("region", { name: "En tu recuerdo" }).getByRole("heading", { name: "Max" })).toBeVisible();
    // Nadie le puso altar: ni velas ni invitación a ponerlo.
    await expect(visible(page, /vela|altar/i)).toHaveCount(0);
    await sinViolaciones(page);
    await enlace(page, "Ver su recuerdo").click();

    // Corregir: solo el mes, sin palabras.
    await boton(page, "Opciones").click();
    await enlace(page, "Editar fecha y palabras").click();
    await expect(page.getByLabel(/Unas palabras/).filter({ visible: true })).toHaveValue(/Te extrañamos/);
    await page.getByLabel(/Unas palabras/).filter({ visible: true }).fill("");
    await page.getByRole("radio", { name: "Sin fecha" }).check();
    await boton(page, "Guardar").click();
    await expect(page).toHaveURL(new RegExp(`/mis-mascotas/${id}$`));
    await expect(visible(page, /El mejor compañero/)).toHaveCount(0);

    // Otra persona no lo ve.
    const otra = await (await browser.newContext()).newPage();
    await crearCuentaConfirmada(otra, correoDePrueba("despedir-otra"));
    for (const ruta of ["", "/despedir", "/altar"]) {
      await otra.goto(`/mis-mascotas/${id}${ruta}`);
      await expect(visible(otra, "Max")).toHaveCount(0);
    }
    await otra.context().close();

    await boton(page, "Opciones").click();
    await page.getByRole("button", { name: /Fue un error/ }).click();
    await expect(visible(page, "Max volvió a Mis mascotas")).toBeVisible();
    await expect(page).toHaveURL(/\/mis-mascotas$/);
    await expect(enlace(page, /Max/)).toBeVisible();
    await expect(visible(page, /Recuerdos/)).toHaveCount(0);
  });

  test("adoptada: detiene el tratamiento y al volver sigue; mientras, solo se consulta", async ({ page }) => {
    await crearCuentaConfirmada(page, correoDePrueba("adoptada"));
    const id = await registrarMascota(page, {
      nombre: "Luna",
      especie: "Gato",
      datos: async (p) => p.getByRole("radio", { name: "Hembra" }).check(),
    });
    await page.goto(`/mis-mascotas/${id}/registrar/tratamiento`);
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Medicamento").filter({ visible: true }).fill("Amoxicilina");
    await boton(page, "Continuar").click();
    await page.getByLabel("Cantidad en cada toma").filter({ visible: true }).fill("1");
    await boton(page, "Continuar").click();
    await expect(visible(page, "Paso 3 de 5 · Horario")).toBeVisible();
    await boton(page, "Continuar").click();
    await boton(page, "Revisar").click();
    await boton(page, "Activar tratamiento").click();
    await expect(page).not.toHaveURL(/registrar/);

    await abrirOpciones(page, id);
    await page.getByRole("button", { name: /Fue adoptada/ }).click();
    const ventana = page.getByRole("dialog", { name: "¡Luna tiene nueva familia!" });
    await expect(ventana.getByText("Si regresa, la traes de vuelta con todo")).toBeVisible();
    await sinViolaciones(page);
    await ventana.getByRole("button", { name: "Sí, fue adoptada" }).click();
    await expect(visible(page, "Luna ya está en tu pared de Adoptados")).toBeVisible();
    await expect(visible(page, /^En su nuevo hogar desde el /)).toBeVisible();

    for (const ruta of ["/", "/agenda"]) {
      await page.goto(ruta);
      await page.waitForLoadState("networkidle");
      await expect(visible(page, /Amoxicilina|Luna/)).toHaveCount(0);
    }

    await page.goto("/mis-mascotas/anteriores");
    await expect(page.getByRole("region", { name: "Adoptados" }).getByRole("heading", { name: "Luna" })).toBeVisible();
    await expect(boton(page, "Volvió conmigo")).toBeVisible();
    await sinViolaciones(page);
    await enlace(page, "Ver su ficha").click();
    await expect(page).toHaveURL(new RegExp(`${id}$`));
    await expect(page.locator("main").filter({ visible: true }).getByText("Luna fue adoptada y está en su nuevo hogar")).toBeVisible();
    await expect(boton(page, "Registrar")).toHaveCount(0);
    await expect(boton(page, "Agregar foto")).toHaveCount(0);
    await sinViolaciones(page);
    await page.getByRole("tab", { name: "Salud" }).click();
    await expect(visible(page, "Amoxicilina")).toBeVisible();

    await boton(page, "Volvió conmigo").click();
    await expect(visible(page, "Luna volvió a Mis mascotas")).toBeVisible();
    await page.goto(`/mis-mascotas/${id}?vista=salud`);
    await expect(visible(page, "Activos ahora")).toBeVisible();
    await expect(visible(page, "Amoxicilina")).toBeVisible();
  });

  test("altar: se arma, se encienden las velas, se arregla y se quita", async ({ page }) => {
    await crearCuentaConfirmada(page, correoDePrueba("altar"));
    const id = await registrarMascota(page, { nombre: "Michi", especie: "Gato" });
    const buffer = await sharp({ create: { width: 900, height: 900, channels: 3, background: "#c98a3a" } }).jpeg().toBuffer();
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Elige una foto").filter({ visible: true }).setInputFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer });
    await boton(page, "Guardar foto").click();
    await expect(page).toHaveURL(/listo|aviso/);

    // Con la mascota activa no hay altar.
    await page.goto(`/mis-mascotas/${id}/altar`);
    await expect(boton(page, "Guardar altar")).toHaveCount(0);
    await page.goto(`/mis-mascotas/${id}/despedir`);
    await page.waitForLoadState("networkidle");
    await boton(page, "Guardar").click();
    await enlace(page, "Ponerle un altar").click();

    const altar = page.getByRole("img", { name: /^Altar de Michi/ }).filter({ visible: true });
    await expect(altar).toHaveAccessibleName(/2 velas encendidas, cempasúchil, estambre, ratón, papel picado/);
    // A un gato se le ofrecen primero el estambre y el ratón.
    await expect(page.getByRole("group", { name: /Juguetes/ }).getByRole("button").first()).toHaveText("Estambre");
    await sinViolaciones(page);
    await boton(page, "Pelota").click();
    await boton(page, "Cuerda").click();
    await expect(visible(page, "Caben tres juguetes. Quita uno para cambiarlo.")).toBeVisible();
    await expect(boton(page, "Cuerda")).toHaveAttribute("aria-pressed", "false");
    await boton(page, "Una").click();
    await boton(page, "Girasoles").click();
    await expect(boton(page, "Quitar altar")).toHaveCount(0);
    await boton(page, "Guardar altar").click();

    await expect(page).toHaveURL(new RegExp(`${id}$`));
    await expect(altar).toHaveAccessibleName(/una vela apagada, girasoles, estambre, ratón, pelota, papel picado/);
    const fotos = page.locator("main img[src^='/fotos/']").filter({ visible: true });
    await expect(fotos.first()).toBeVisible();
    // Con una sola foto el marco no cambia.
    await expect(boton(page, "Detener las fotos")).toHaveCount(0);
    // Con altar también se agregan fotos, y sin fotos de festejos no hay «Festejos».
    await expect(boton(page, "Agregar foto").first()).toBeVisible();
    await page.getByRole("tab", { name: "Fotos" }).click();
    await expect(boton(page, "Agregar foto")).toBeVisible();
    await expect(boton(page, "Festejos")).toHaveCount(0);
    await page.getByRole("tab", { name: "Resumen" }).click();
    await boton(page, "Encender la vela").click();
    await expect(visible(page, "Encendida hasta mañana")).toBeVisible();
    await expect(altar).toHaveAccessibleName(/una vela encendida/);
    await sinViolaciones(page);

    // En la repisa salen las velas de su altar, y ahí también se encienden.
    await page.goto("/mis-mascotas/anteriores");
    await expect(visible(page, "Encendida hasta mañana")).toBeVisible();
    await expect(page.locator("main svg[data-lit]").filter({ visible: true })).toHaveCount(1);
    await sinViolaciones(page);
    await enlace(page, "Ver su recuerdo").click();

    await enlace(page, "Arreglar altar").click();
    await page.getByRole("group", { name: "Velas" }).getByRole("button", { name: "Ninguna" }).click();
    await boton(page, "Guardar altar").click();
    await expect(page).toHaveURL(new RegExp(`${id}$`));
    await expect(altar).not.toHaveAccessibleName(/vela/);
    await expect(page.getByRole("button", { name: /Encender/ }).filter({ visible: true })).toHaveCount(0);

    await enlace(page, "Arreglar altar").click();
    await boton(page, "Quitar altar").click();
    await expect(visible(page, /Quitaste el altar/)).toBeVisible();
    await expect(altar).toHaveCount(0);
    await expect(enlace(page, "Ponerle un altar")).toBeVisible();
  });

  test("registrar a quien ya no está: su recuerdo, sus fotos en el altar y el enlace del perfil", async ({ page }) => {
    test.slow();
    await crearCuentaConfirmada(page, correoDePrueba("recuerdo"));
    // Los pasos son los del teléfono; en escritorio todo va en una página.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/mis-mascotas/nueva");
    await enlace(page, "¿Ya no está contigo?").click();
    await expect(page.getByRole("heading", { level: 1, name: "Guardar su recuerdo" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await boton(page, "Continuar").click();
    await expect(visible(page, "Paso 1 de 4 · Nombre, especie y raza")).toBeVisible();
    await page.getByLabel("Nombre").filter({ visible: true }).fill("Canela");
    await page.getByRole("radio", { name: "Perro", exact: true }).check();
    await boton(page, "Continuar").click();
    await expect(visible(page, "Paso 2 de 4 · Sus fechas (opcional)")).toBeVisible();
    await sinViolaciones(page);

    // Falleció antes de nacer: vuelve a ese paso y conserva lo escrito.
    const nacio = page.getByRole("region", { name: "¿Cuándo nació?" });
    const fallecio = page.getByRole("region", { name: "¿Cuándo falleció?" });
    await nacio.getByLabel("Año", { exact: true }).last().fill("2010");
    await fallecio.getByLabel("Año", { exact: true }).last().fill("2009");
    await boton(page, "Continuar").click();
    await page.getByLabel(/Unas palabras/).filter({ visible: true }).fill("Siempre en la puerta.");
    await boton(page, "Guardar y seguir").click();
    await expect(visible(page, /Revisa la fecha/)).toBeVisible();
    await expect(visible(page, /Paso 2 de 4/)).toBeVisible();
    await expect(nacio.getByLabel("Año", { exact: true }).last()).toHaveValue("2010");
    await fallecio.getByLabel("Año", { exact: true }).last().fill("2022");
    await boton(page, "Continuar").click();
    await boton(page, "Guardar y seguir").click();

    await expect(page).toHaveURL(/\/foto\?alta=1$/);
    const id = new URL(page.url()).pathname.split("/")[2]!;
    await expect(visible(page, "Paso 4 de 4 · Su foto (opcional)")).toBeVisible();
    const foto = async (background: string) => ({
      name: "foto.jpg",
      mimeType: "image/jpeg",
      buffer: await sharp({ create: { width: 900, height: 900, channels: 3, background } }).jpeg().toBuffer(),
    });
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Elige una foto").filter({ visible: true }).setInputFiles(await foto("#c98a3a"));
    await boton(page, "Guardar foto").click();
    await page.setViewportSize({ width: 1280, height: 720 });
    // Sin «¡Listo!»: termina en su recuerdo.
    await expect(page).toHaveURL(new RegExp(`${id}\\?foto=`));
    await expect(visible(page, "2010 – 2022")).toBeVisible();
    await expect(visible(page, "Siempre en la puerta.")).toBeVisible();
    await page.goto(`/mis-mascotas/${id}/foto?nueva=1`);
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Elige una foto").filter({ visible: true }).setInputFiles(await foto("#36aaa3"));
    await boton(page, "Guardar foto").click();
    await expect(page).toHaveURL(/aviso=foto/);

    await page.goto(`/mis-mascotas/${id}/altar`);
    await page.waitForLoadState("networkidle");
    await boton(page, "Guardar altar").click();
    await expect(page).toHaveURL(new RegExp(`${id}$`));
    // Dos fotos: la del marco cambia sola, y tocarlo la detiene.
    const puesta = page.locator("main img[data-shown]").filter({ visible: true });
    const primera = await puesta.getAttribute("src");
    await expect(puesta).not.toHaveAttribute("src", primera!, { timeout: 9000 });
    await sinViolaciones(page);
    await boton(page, "Detener las fotos").click();
    await expect(visible(page, "Las fotos se detuvieron")).toBeVisible();
    await expect(boton(page, "Seguir cambiando las fotos")).toBeVisible();

    // Solo hay quien ya no está: el enlace sigue a la mano.
    await page.goto("/mis-mascotas");
    await enlace(page, "Recuerdos (1)").click();
    await expect(enlace(page, "Guardar otro recuerdo")).toHaveAttribute("href", "/mis-mascotas/anteriores/agregar");

    // Desde el perfil de una mascota activa se llega a las mismas opciones que en Editar.
    const activa = await registrarMascota(page, { nombre: "Zeus", especie: "Perro" });
    await page.goto(`/mis-mascotas/${activa}`);
    await page.waitForLoadState("networkidle");
    await boton(page, "¿Zeus ya no está contigo?").click();
    await expect(page.getByRole("dialog", { name: "¿Qué pasó con Zeus?" })).toBeVisible();
    await enlace(page, /Falleció/).click();
    await expect(page.getByRole("heading", { level: 1, name: "Despedir a Zeus" })).toBeVisible();
  });

  test("guardar su recuerdo en una página: el marco se llena, con su foto", async ({ page }) => {
    await crearCuentaConfirmada(page, correoDePrueba("recuerdo-pagina"));
    await page.goto("/mis-mascotas/anteriores/agregar");
    await page.waitForLoadState("networkidle");
    await expect(boton(page, "Continuar")).toHaveCount(0);
    await sinViolaciones(page);
    await boton(page, "Guardar recuerdo").click();
    const nombre = page.getByLabel("Nombre").filter({ visible: true });
    await expect(nombre).toBeFocused();
    await nombre.fill("Canela");
    await page.getByRole("radio", { name: "Perro", exact: true }).check();
    const nacio = page.getByRole("region", { name: "¿Cuándo nació?" }).getByLabel("Año", { exact: true }).last();
    const fallecio = page.getByRole("region", { name: "¿Cuándo falleció?" }).getByLabel("Año", { exact: true }).last();
    await nacio.fill("2010");
    await fallecio.fill("2009");
    await page.getByLabel("Solo las ves tú").filter({ visible: true }).fill("Siempre en la puerta.");
    await expect(visible(page, "«Siempre en la puerta.»")).toBeVisible();
    const buffer = await sharp({ create: { width: 900, height: 900, channels: 3, background: "#c98a3a" } }).jpeg().toBuffer();
    await page.getByTestId("form-photo").setInputFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer });
    await boton(page, "Usar esta foto").click();
    await expect(boton(page, "Cambiar o encuadrar foto")).toBeVisible();

    // Lo que rechaza el servidor deja todo lo escrito, también la foto.
    await boton(page, "Guardar recuerdo").click();
    await expect(visible(page, /Revisa la fecha/)).toBeVisible();
    await expect(nombre).toHaveValue("Canela");
    await expect(boton(page, "Cambiar o encuadrar foto")).toBeVisible();
    await fallecio.fill("2022");
    await expect(visible(page, "2010 – 2022")).toBeVisible();
    await sinViolaciones(page);
    await boton(page, "Guardar recuerdo").click();
    await expect(page).toHaveURL(/\/mis-mascotas\/[0-9a-f-]{36}$/);
    await expect(visible(page, "2010 – 2022")).toBeVisible();
    await expect(page.locator("main img[src^='/fotos/']").filter({ visible: true }).first()).toBeVisible();
  });

  test("aniversario: apagado de entrada; al pedirlo, una tarjeta en Inicio", async ({ page }) => {
    await crearCuentaConfirmada(page, correoDePrueba("aniversario"));
    const id = await registrarMascota(page, { nombre: "Nala", especie: "Gato" });
    await page.goto(`/mis-mascotas/${id}/despedir`);
    await page.waitForLoadState("networkidle");
    await elegirFecha(page, "Fecha", hace(2));
    await boton(page, "Guardar").click();
    await expect(page).toHaveURL(new RegExp(`${id}$`));

    await page.goto("/");
    await expect(page.getByRole("region", { name: "Mis mascotas" })).toBeVisible();
    await expect(visible(page, /Nala/)).toHaveCount(0);
    await page.goto("/cuenta/avisos");
    const recordar = page.getByRole("switch", { name: "Recordar a quienes ya no están" });
    await expect(recordar).not.toBeChecked();
    await cambiar(recordar);
    await expect(recordar).toBeChecked();
    await page.goto("/");
    await enlace(page, /Hoy hace 2 años que Nala se fue/).click();
    await expect(page).toHaveURL(new RegExp(`${id}$`));
  });
});
