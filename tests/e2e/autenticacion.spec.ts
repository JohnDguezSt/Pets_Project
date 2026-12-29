import { expect, test, type Page } from "@playwright/test";
import { cerrarSesion, CONTRASENA, crearCuentaConfirmada } from "./helpers/cuentas";
import { correoDePrueba, enlaceDelCorreo } from "./helpers/correo";
import { sinViolaciones } from "./helpers/mascotas";

/*
 * Recorridos de cuenta contra Supabase LOCAL (Docker). Envían correos reales
 * a Mailpit, así que corren solo en el proyecto de escritorio para no duplicar
 * cuentas ni chocar con los límites de envío.
 */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "escritorio", "Recorridos con correo: solo en escritorio.");
});

async function entrar(page: Page, correo: string, contrasena: string) {
  await page.getByLabel("Correo electrónico").filter({ visible: true }).fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill(contrasena);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test.describe("cuenta", () => {
  test.use({ timezoneId: "America/Mazatlan" });

  test("crear cuenta, confirmar correo, salir y volver a entrar", async ({ page }) => {
    const correo = correoDePrueba("alta");
    await crearCuentaConfirmada(page, correo);

    // La app abre en Inicio.
    await expect(page.getByRole("heading", { level: 1, name: "Hola" })).toBeVisible();

    // La sesión sobrevive a recargar.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Hola" })).toBeVisible();

    // Salir: solo desde el perfil de la cuenta.
    await expect(page.getByRole("button", { name: /^(Salir|Cerrar sesión)$/ })).toHaveCount(0);
    await cerrarSesion(page);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("link", { name: "Ya tengo cuenta" })).toBeVisible();

    // Sin sesión, la página protegida manda a entrar y luego regresa.
    await page.goto("/mis-mascotas");
    await expect(page).toHaveURL(/\/entrar\?siguiente=%2Fmis-mascotas$/);
    await entrar(page, correo, CONTRASENA);
    await expect(page).toHaveURL(/\/mis-mascotas$/);

    // También si se envía antes de que llegue el campo con el destino.
    await cerrarSesion(page);
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/mis-mascotas");
    await page.locator('input[name="siguiente"]').evaluate((campo) => campo.remove());
    await entrar(page, correo, CONTRASENA);
    await expect(page).toHaveURL(/\/mis-mascotas$/);
  });

  test("la zona horaria del navegador se guarda en la cuenta", async ({ page }) => {
    const correo = correoDePrueba("zona");
    await crearCuentaConfirmada(page, correo);

    // Lee la propia fila de `parties` con la sesión de la persona (RLS en acción).
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
    const login = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: key, "content-type": "application/json" },
      body: JSON.stringify({ email: correo, password: CONTRASENA }),
    });
    const { access_token } = (await login.json()) as { access_token: string };
    const res = await fetch(`${url}/rest/v1/parties?select=time_zone,locale`, {
      headers: { apikey: key, authorization: `Bearer ${access_token}` },
    });
    expect(await res.json()).toEqual([{ time_zone: "America/Mazatlan", locale: "es-MX" }]);
  });

  test("datos inválidos: errores en cada campo y foco en el primero", async ({ page }) => {
    await page.goto("/crear-cuenta");
    await page.getByLabel("Correo electrónico").filter({ visible: true }).fill("no-es-correo");
    await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill("corta");
    await page.getByRole("button", { name: "Crear cuenta" }).click();

    const correo = page.getByLabel("Correo electrónico").filter({ visible: true });
    await expect(correo).toHaveAttribute("aria-invalid", "true");
    await expect(correo).toBeFocused();
    await expect(correo).toHaveAccessibleDescription(/correo válido/);
    await expect(page.getByLabel("Contraseña", { exact: true }).filter({ visible: true })).toHaveAccessibleDescription(/al menos 8 caracteres/);
    // El correo escrito se conserva; la contraseña no se devuelve.
    await expect(correo).toHaveValue("no-es-correo");
    await expect(page.getByLabel("Contraseña", { exact: true }).filter({ visible: true })).toHaveValue("");
  });

  test("las contraseñas distintas se avisan al salir del campo y no crean la cuenta", async ({ page }) => {
    await page.goto("/crear-cuenta");
    await page.waitForLoadState("networkidle");
    const confirma = page.getByLabel("Confirma tu contraseña").filter({ visible: true });
    await page.getByLabel("Correo electrónico").filter({ visible: true }).fill(correoDePrueba("distintas"));
    await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill(CONTRASENA);
    await confirma.fill("una frase distinta");
    await confirma.blur();
    await expect(confirma).toHaveAccessibleDescription(/no coinciden/);
    await sinViolaciones(page);
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(confirma).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("heading", { name: "Revisa tu correo" })).toHaveCount(0);
  });

  test("si el correo no llegó, se envía otra vez y ese enlace confirma", async ({ page }) => {
    const correo = correoDePrueba("reenvio");
    await page.goto("/crear-cuenta");
    await page.getByLabel("Correo electrónico").filter({ visible: true }).fill(correo);
    await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill(CONTRASENA);
    await page.getByLabel("Confirma tu contraseña").filter({ visible: true }).fill(CONTRASENA);
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Revisa tu correo" })).toBeVisible();
    await sinViolaciones(page);
    // Supabase pide un segundo entre dos envíos a la misma persona.
    await page.waitForTimeout(1200);
    await page.getByRole("button", { name: "envíalo otra vez" }).click();
    await expect(page.getByText("Si hacía falta confirmarlo, te enviamos otro enlace.")).toBeVisible();
    await page.goto(await enlaceDelCorreo(correo, /Confirm|Confirma/));
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(page).toHaveURL(/localhost:\d+\/$/);
  });

  test("contraseña incorrecta: mensaje genérico", async ({ page }) => {
    await page.goto("/entrar");
    await entrar(page, correoDePrueba("nadie"), "contraseña equivocada");
    await expect(page.getByText("El correo o la contraseña no coinciden.")).toBeVisible();
    await expect(page).toHaveURL(/\/entrar/);
  });

  test("no redirige a otros sitios después de entrar", async ({ page }) => {
    const correo = correoDePrueba("redir");
    await crearCuentaConfirmada(page, correo);
    await cerrarSesion(page);
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/entrar?siguiente=https%3A%2F%2Fevil.example%2Frobar");
    // La regla en sí se prueba sin navegador en redireccion-segura.spec.ts.
    await expect(page.locator('input[name="siguiente"]')).toHaveValue("/");
    await entrar(page, correo, CONTRASENA);
    await expect(page).toHaveURL(/^http:\/\/localhost:3100\/$/);
  });

  test("con sesión, entrar y crear cuenta mandan a Inicio", async ({ page }) => {
    await crearCuentaConfirmada(page, correoDePrueba("invitado"));
    await page.goto("/entrar");
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    await page.goto("/crear-cuenta");
    await expect(page).toHaveURL(/localhost:\d+\/$/);
  });

  test("recuperar contraseña de punta a punta", async ({ page }) => {
    const correo = correoDePrueba("recupera");
    await crearCuentaConfirmada(page, correo);
    await cerrarSesion(page);
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/recuperar");
    await page.getByLabel("Correo electrónico").filter({ visible: true }).fill(correo);
    await page.getByRole("button", { name: "Enviar enlace" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Revisa tu correo" })).toBeFocused();
    await expect(page.getByText(/Si hay una cuenta con ese correo/)).toBeVisible();

    const enlace = await enlaceDelCorreo(correo, /Reset|Restablece/);
    await page.goto(enlace);
    await expect(page).toHaveURL(/tipo=recuperacion/);
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(page).toHaveURL(/\/nueva-contrasena$/);

    const nueva = "otra frase larga distinta";
    await page.getByLabel("Contraseña nueva").filter({ visible: true }).fill(nueva);
    await page.getByLabel("Confirma tu contraseña").filter({ visible: true }).fill("otra cosa distinta");
    await page.getByRole("button", { name: "Guardar contraseña" }).click();
    await expect(page.getByLabel("Confirma tu contraseña").filter({ visible: true })).toHaveAccessibleDescription(/no coinciden/);
    // El campo avisa solo; hay que esperar además al servidor, porque al responder vacía los campos.
    await expect(page.getByText("Revisa los datos marcados.")).toBeVisible();
    await page.getByLabel("Contraseña nueva").filter({ visible: true }).fill(nueva);
    await page.getByLabel("Confirma tu contraseña").filter({ visible: true }).fill(nueva);
    await page.getByRole("button", { name: "Guardar contraseña" }).click();
    await expect(page).toHaveURL(/\/entrar$/);
    await expect(page.getByText("Ya puedes entrar con tu contraseña nueva")).toBeVisible();

    await entrar(page, correo, CONTRASENA);
    await expect(page.getByText("El correo o la contraseña no coinciden.")).toBeVisible();
    await entrar(page, correo, nueva);
    await expect(page).toHaveURL(/localhost:\d+\/$/);
  });

  test("un enlace de confirmación usado o inventado no da acceso", async ({ page }) => {
    await page.goto("/auth/confirmar?tipo=alta&token_hash=inventado&type=email");
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(page.getByText("El enlace ya se usó o venció")).toBeVisible();

    await page.goto("/auth/confirmar?tipo=alta&code=inventado");
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(page.getByText("Abre el enlace en el mismo navegador")).toBeVisible();

    await page.goto("/mis-mascotas");
    await expect(page).toHaveURL(/\/entrar/);
  });

  test("el enlace del correo abierto en otro navegador explica qué hacer", async ({ page, browser }) => {
    const correo = correoDePrueba("otro-navegador");
    await page.goto("/crear-cuenta");
    await page.getByLabel("Correo electrónico").filter({ visible: true }).fill(correo);
    await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill(CONTRASENA);
    await page.getByLabel("Confirma tu contraseña").filter({ visible: true }).fill(CONTRASENA);
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Revisa tu correo" })).toBeFocused();

    const otro = await browser.newPage();
    await otro.goto(await enlaceDelCorreo(correo, /Confirm|Confirma/));
    await otro.getByRole("button", { name: "Confirmar" }).click();
    await expect(otro.getByText("Abre el enlace en el mismo navegador")).toBeVisible();
    await otro.close();
  });
});

test("sin sesión, las pantallas salen y entran animadas, también al volver con el navegador", async ({ page }) => {
  await page.goto("/");
  // Anota cada animación del cambio de pantalla y las copias que quedaron al volver.
  await page.evaluate(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    const look = () => {
      for (const animation of document.getAnimations()) {
        const { effect } = animation;
        if (!(effect instanceof KeyframeEffect) || !("animationName" in animation)) continue;
        const where = effect.pseudoElement?.startsWith("::view-transition") ? "cambio" : effect.target?.matches("main, [inert]") ? "volver" : null;
        if (where) seen.add(`${where} ${animation.animationName}`);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  const seen = () => page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);

  await page.getByRole("link", { name: "Ya tengo cuenta" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await expect.poll(seen).toEqual(expect.arrayContaining(["cambio motion-fade-out", "cambio motion-rise-in"]));

  await page.goBack();
  await expect.poll(seen).toEqual(expect.arrayContaining(["volver motion-fade-out", "volver motion-rise-in"]));
  await expect(page.locator("main").filter({ visible: true })).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Ya tengo cuenta" })).toBeVisible();
});
