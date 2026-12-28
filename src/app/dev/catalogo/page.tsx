import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Cluster, Container, Grid, Stack } from "@/design-system/layout";
import { Alert, EmptyState, FormField } from "@/design-system/patterns";
import { Button, ButtonLink, Card, Checkbox, Combobox, DatePicker, Input, RadioGroup, Select } from "@/design-system/primitives";
import { SwitchSample } from "./SwitchSample";
import { AdBanner } from "@/features/ads/AdBanner";
import { AdSlot } from "@/features/ads/AdSlot";
import type { AdCampaign } from "@/features/ads/campaigns";
import { isCatalogEnabled } from "./enabled";
import { HomeSky } from "@/features/home/HomeSky";
import { SKIES } from "@/features/home/sky";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Catálogo de componentes",
  robots: { index: false, follow: false },
};

/**
 * Catálogo interno (doc. 16 §10): cada componente con sus variantes y estados,
 * en tema claro y oscuro a la vez. Los ejemplos son ficticios.
 */
export default function CatalogPage() {
  if (!isCatalogEnabled()) notFound();

  return (
    <Container as="main" className={styles.page}>
      <Stack gap="section">
        <Stack gap="xs" as="header">
          <h1>Catálogo de componentes</h1>
          <p className={styles.muted}>Interno. Solo visible en desarrollo y vistas previas.</p>
        </Stack>

        <Specimen title="Button">
          {(theme) => (
            <Stack gap="md">
              <Cluster>
                <Button>Guardar</Button>
                <Button variant="secondary">Editar</Button>
                <Button variant="ghost">Cancelar</Button>
                <Button variant="danger">Eliminar</Button>
              </Cluster>
              <Cluster>
                <Button size="sm">Pequeño</Button>
                <Button disabled>Deshabilitado</Button>
                <Button loading loadingLabel="Guardando…" id={`btn-loading-${theme}`}>
                  Guardar
                </Button>
              </Cluster>
              <Cluster>
                <ButtonLink href="/dev/catalogo">Registrar mascota</ButtonLink>
                <ButtonLink href="/dev/catalogo" variant="ghost">
                  Volver
                </ButtonLink>
              </Cluster>
            </Stack>
          )}
        </Specimen>

        <Specimen title="FormField + Input + Select + Combobox + DatePicker">
          {(theme) => (
            <Stack gap="lg">
              <FormField id={`name-${theme}`} label="Nombre" required hint="Como lo llamas en casa.">
                {(control) => <Input {...control} name="name" autoComplete="off" />}
              </FormField>
              <FormField id={`chip-${theme}`} label="Fecha aproximada de nacimiento">
                {(control) => <DatePicker {...control} name="birth" max="2026-12-31" defaultValue="2023-03-04" />}
              </FormField>
              <FormField
                id={`weight-${theme}`}
                label="Peso en kg"
                error="Escribe un número mayor que 0."
              >
                {(control) => <Input {...control} name="weight" inputMode="decimal" defaultValue="0" />}
              </FormField>
              <FormField id={`group-${theme}`} label="Grupo">
                {(control) => (
                  <Select
                    {...control}
                    name="group"
                    placeholder="Elige un grupo"
                    options={[
                      { value: "dog", label: "Perro" },
                      { value: "cat", label: "Gato" },
                      { value: "small-mammal", label: "Mamífero pequeño" },
                      { value: "bird", label: "Ave" },
                      { value: "reptile", label: "Reptil" },
                      { value: "fish", label: "Pez" },
                      { value: "other", label: "Otro", disabled: true },
                    ]}
                  />
                )}
              </FormField>
              <FormField id={`breed-${theme}`} label="Raza" hint="Escríbela o elige una.">
                {(control) => (
                  <Combobox
                    {...control}
                    name="breed"
                    suggestions={["Beagle", "Bulldog francés", "Chihuahua", "Golden retriever", "Husky", "Labrador", "Poodle", "Pug"]}
                  />
                )}
              </FormField>
              <FormField id={`disabled-${theme}`} label="Campo deshabilitado">
                {(control) => <Input {...control} name="disabled" disabled defaultValue="No editable" />}
              </FormField>
            </Stack>
          )}
        </Specimen>

        <Specimen title="RadioGroup">
          {(theme) => (
            <Stack gap="lg">
              <RadioGroup
                id={`sex-${theme}`}
                name={`sex-${theme}`}
                legend="Sexo"
                defaultValue="unknown"
                options={[
                  { value: "female", label: "Hembra" },
                  { value: "male", label: "Macho" },
                  { value: "unknown", label: "No lo sé" },
                ]}
              />
              <RadioGroup
                id={`sterilized-${theme}`}
                name={`sterilized-${theme}`}
                legend="¿Está esterilizado?"
                orientation="horizontal"
                error="Elige una opción."
                options={[
                  { value: "yes", label: "Sí" },
                  { value: "no", label: "No" },
                  { value: "unknown", label: "No lo sé", hint: "Puedes cambiarlo después." },
                ]}
              />
            </Stack>
          )}
        </Specimen>

        <Specimen title="Checkbox">
          {(theme) => (
            <Stack gap="xs">
              <Checkbox id={`uncertain-${theme}`} name="uncertain" label="No estoy seguro de la especie exacta" />
              <Checkbox
                id={`hint-${theme}`}
                name="hint"
                label="Con aclaración"
                hint="Texto breve debajo de la etiqueta."
                defaultChecked
              />
              <Checkbox id={`off-${theme}`} name="off" label="Deshabilitada" disabled />
            </Stack>
          )}
        </Specimen>

        <Specimen title="Switch">
          {() => (
            <Stack gap="xs">
              <SwitchSample label="Encendido" hint="Cambia al tocarlo, sin guardar." initial />
              <SwitchSample label="Apagado" />
            </Stack>
          )}
        </Specimen>

        <Specimen title="Alert">
          {() => (
            <Stack gap="sm">
              <Alert tone="info" title="La comunidad llegará después">
                Por ahora puedes registrar a tus animales.
              </Alert>
              <Alert tone="success" title="Cambios guardados" />
              <Alert tone="warning" title="Sin conexión">
                Tus datos siguen en este dispositivo. Vuelve a intentarlo cuando tengas internet.
              </Alert>
              <Alert tone="danger" title="No pudimos guardar">
                Revisa los campos marcados.
              </Alert>
            </Stack>
          )}
        </Specimen>

        <Specimen title="Card y EmptyState">
          {() => (
            <Stack gap="md">
              <Grid min="sm">
                <Card as="article">
                  <Stack gap="xs">
                    <h3>Nombre largo de ejemplo para probar el ajuste de línea</h3>
                    <p className={styles.muted}>Ejemplo ficticio · Gato</p>
                  </Stack>
                </Card>
                <Card as="article" padding="sm">
                  <Stack gap="xs">
                    <h3>Relleno pequeño</h3>
                    <p className={styles.muted}>Ejemplo ficticio · Conejo</p>
                  </Stack>
                </Card>
              </Grid>
              <EmptyState
                headingLevel={3}
                title="Agrega a tu primera mascota"
                description="Empieza con su nombre y especie. Lo demás puede esperar."
                action={<Button>Agregar mascota</Button>}
              />
            </Stack>
          )}
        </Specimen>

        <Specimen title="AdBanner (publicidad, solo imagen)">
          {(theme) => <AdBanner campaign={{ ...sampleBanner, id: `ejemplo-${theme}` }} />}
        </Specimen>

        <Stack gap="sm" as="section" aria-label="Cielo de Inicio">
          <h2>Cielo de Inicio: mañana, tarde y noche, y el grano de las ilustraciones</h2>
          <Grid min="lg" gap="md">
            {SKIES.map((sky) => (
              <div key={sky} className={styles.sky}>
                <HomeSky at={sky} />
                <span className={`${styles.grain} grain`} />
              </div>
            ))}
          </Grid>
        </Stack>

        {/* Solo sobre el fondo claro: la publicidad nunca va en zonas de tinta. */}
        <Stack gap="sm" as="section" aria-label="AdSlot sin campaña">
          <h2>AdSlot sin campaña («Anúnciate aquí»)</h2>
          <Grid min="lg" gap="md">
            <AdSlot slot="home" today="2026-12-16" quiet />
            <AdSlot slot="petProfile" today="2026-12-16" />
          </Grid>
        </Stack>
      </Stack>
    </Container>
  );
}

/** Banner de muestra: imagen SVG en línea, sin pedir nada a la red. */
const sampleSvg = (w: number, h: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#1f6f8b"/><text x="60" y="${h / 2}" font-size="${h / 7}" fill="#fff" font-family="sans-serif">Banner de ejemplo</text></svg>`,
  )}`;

const sampleBanner: AdCampaign = {
  id: "ejemplo",
  alt: "Negocio de ejemplo: 20 % en baños",
  href: "https://example.com",
  wide: sampleSvg(1200, 500),
  slots: [],
  starts: "2026-01-01",
  ends: "2026-12-31",
};

/**
 * Muestra el mismo ejemplo sobre marfil y sobre una zona de tinta (.toneInk),
 * las dos superficies del diseño. No hay tema oscuro.
 */
function Specimen({ title, children }: { title: string; children: (tone: "page" | "ink") => ReactNode }) {
  return (
    <Stack gap="sm" as="section" aria-label={title}>
      <h2>{title}</h2>
      <Grid min="lg" gap="md">
        {(["page", "ink"] as const).map((tone) => (
          <div key={tone} data-tone={tone} className={tone === "ink" ? `${styles.theme} toneInk` : styles.theme}>
            <p className={styles.themeLabel}>{tone === "page" ? "Sobre marfil" : "Sobre tinta"}</p>
            {children(tone)}
          </div>
        ))}
      </Grid>
    </Stack>
  );
}
