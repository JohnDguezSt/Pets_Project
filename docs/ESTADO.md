# Estado del proyecto

Lista breve de decisiones técnicas, trabajo terminado y pendientes. Se actualiza en cada pull request.

## Decisiones técnicas

| Decisión | Estado | Referencia |
| --- | --- | --- |
| Next.js (App Router) + TypeScript estricto, desplegado en Vercel | Aprobada 17 nov 2026 | [ADR 0001](adr/0001-stack.md) |
| Supabase (PostgreSQL, Auth, Storage) como backend | Aprobada | Instrucciones del proyecto |
| CSS nativo + `@layer` + CSS Modules + tokens; sin Tailwind | Aprobada (R22-8) | Doc. 16 §6 |
| Un solo aspecto (sin tema claro/oscuro ni preferencia del sistema), decisión del responsable 2026-12-16; zonas de tinta con la clase `toneInk` | Implementada | `src/design-system/tokens/semantic.css` |
| Paleta, tipografía y radios provisionales y neutros | Provisional hasta la marca (R24-1, R24-2, R24-4) | Doc. 20 §20 |
| Idioma `es-MX`; zona horaria por persona; instantes en UTC | Aprobada | Precisión 3 |
| Server Components por defecto; Client Components cuando la interacción lo justifique | Aprobada | Precisión 2 |
| Repositorio público: nunca secretos ni datos reales | Decisión del 17 nov 2026 | — |
| Supabase "Pets Platform" (us-west-2) = desarrollo; producción será otro proyecto | Aprobada | Precisión 7 |
| Migraciones nunca automáticas: integración GitHub de Supabase sin despliegue automático | Aplicada | — |
| Componentes sobre elementos HTML nativos; sin biblioteca *headless* hasta el primer Dialog o ComboBox | Aplicada | Doc. 16 §7 |
| Pruebas de accesibilidad automáticas con Playwright + axe (WCAG 2.2 AA) en la CI | Aplicada | Doc. 16 §11 |
| Catálogo interno `/dev/catalogo` solo en desarrollo y vistas previas | Aplicada | Doc. 16 §10 |
| Responsabilidad en `bonds`; el animal no tiene campo de dueño | Implementada | Docs. 2 y 7 |
| Alta solo con `create_animal()` (atómica, identidad por `auth.uid()`, `SECURITY DEFINER` con `search_path` vacío y EXECUTE solo para `authenticated`) | Implementada | Precisión 1 |
| Sin INSERT ni DELETE directos para personas; UPDATE solo en columnas de perfil | Implementada | `supabase/migrations/` |
| Privilegios por defecto retirados en `public`: cada tabla o función nueva necesita concesión explícita | Implementada | `supabase/migrations/` |
| Nulo = "no se preguntó"; `unknown` = "no lo sé". Fechas parciales con precisión | Implementada | Doc. 7 |
| Catálogo de especies (34 taxones, 10 grupos de cuidado) como datos de referencia en la migración | Implementada | Doc. 7 |
| Pruebas pgTAP de permisos y RLS en la CI con base local desechable | Aplicada | Precisión 5 |
| Autenticación con correo y contraseña de Supabase Auth, verificación de correo obligatoria; llaves de acceso después | Implementada | Doc. 21, O-03 |
| Sesión en cookies con `@supabase/ssr`; `getClaims()` (verifica la firma) en servidor; solo URL y clave publicable en la app | Implementada | Precisión 1 |
| Proxy de Next renueva la sesión; cada página y Server Action vuelve a verificarla (el proxy no es la única barrera) | Implementada | Doc. Next 16 |
| Confirmación de enlaces por botón (POST) en `/auth/confirmar`. Acepta las plantillas por defecto de Supabase (`code`, mismo navegador) y las propias (`token_hash`, cualquier navegador) | Implementada | — |
| Correo de Supabase y plantillas por defecto (en inglés) mientras no haya SMTP propio; Resend + plantillas en español (`supabase/templates/`) antes de la alfa | Decisión del 22 nov 2026 | — |
| Mismo mensaje exista o no la cuenta (alta y recuperación): no se revela qué correos están registrados | Implementada | — |
| Regreso tras entrar solo a rutas internas (`safeNextPath`) | Implementada | — |
| Cambiar la contraseña cierra todas las sesiones | Implementada | — |
| Las pruebas de navegador solo corren contra Supabase local (la configuración lo impide si no) | Aplicada | Precisión 7 |
| Mis mascotas lee con la sesión de la persona: RLS decide qué animales ve (vínculo activo); la app no filtra por persona | Implementada | M-01 |
| Alta desde un Server Action que valida con Zod y llama a `create_animal()`; nunca envía un identificador de persona | Implementada | M-08, precisión 1 |
| Edad calculada con la fecha civil de la persona en su zona horaria; con mes o año aproximada («Unos 2 años») | Implementada | Doc. 7, precisión 3 |
| Editar es un UPDATE con la sesión de la persona: deciden los permisos por columna y la política `animals_update_tutor`; sin función nueva ni migración | Implementada | M-15 |
| Animal ajeno, inexistente o con identificador inválido: la misma página «No encontramos este animal» | Implementada | M-03 |
| Ids de formulario únicos con `useId`: Next conserva ocultas las páginas visitadas y los ids repetidos rompían las etiquetas | Aplicada | — |
| Tras guardar se invalida la caché de `/mis-mascotas` (`revalidatePath`) y el formulario de edición se vuelve a montar con cada versión | Aplicada | — |
| Fotos en bucket privado `animal-photos` (solo WebP, 2 MB); ruta `<animal>/<foto>/(grande\|miniatura\|original).webp`; ver exige vínculo activo, subir o borrar exige tutor; sin clave de servicio | Implementada | Precisión 6 |
| Metadatos eliminados en el servidor con sharp (GPS, cámara, fecha, ICC, XMP); el navegador reduce la foto antes de enviarla (límite de Vercel ~4.5 MB) | Implementada | Precisión 6 |
| Las fotos se muestran con enlaces firmados de 1 hora; cada foto nueva usa otra ruta (sin sobrescribir); desde la galería, elegir otra ya no borra la anterior (solo al reencuadrar) | Implementada | — |
| Galería: una fila por foto en `animal_photos`; `animals.photo_path` es la principal. Escribir solo con `add_animal_photo()` y `delete_animal_photo()` (tutor vigente, `SECURITY DEFINER`, `search_path` vacío) | Implementada | Precisión 1 |
| Festejos calculados en `src/domain/celebrations` con la fecha civil de la persona; nunca se inventa un día; cada mes solo el primer año y no en peces, reptiles ni anfibios | Aprobada 22 dic 2026 | Maqueta de cumpleaños |
| Tipos de la base generados (`pnpm db:types` → `src/server/database.types.ts`) | Aplicada | — |
| Hito 2: registros de salud (vacuna, peso, nota) en `health_records` + detalle por tipo; autor de la sesión, fuente «tutor», validación profesional siempre vacía | Implementada (PR A) | Docs. 7 §4–5, 17 §1 |
| Escribir el expediente solo con `record_health()`, `correct_health()` y `void_health()` (tutor vigente, `SECURITY DEFINER`, `search_path` vacío); leer con cualquier vínculo vigente | Implementada (PR A) | Precisión 1 |
| Nada se borra: corregir guarda la versión anterior en `health_record_versions`; anular pide motivo y conserva el registro | Implementada (PR A) | Doc. 7 §5, D4 |
| La app no calcula fechas de vacunación: la próxima fecha solo existe si la persona la captura | Aprobada 17 dic 2026 | UX-9, D5 |
| Hito 3: tratamientos con pauta simple (horas fijas al día, cada N horas con N que divide el día, cada 2 o 3 días, días de la semana); siempre con fin, máximo 180 días | Aprobada 21 dic 2026 (D2) | Docs. 13 §1, 21 §2 |
| Horas locales en la zona del tratamiento; cada toma se guarda como instante UTC y se crea al activar (`treatment_doses`); «atrasada» se calcula | Implementada (hito 3, PR A) | Precisión 3, doc. 21 H5 |
| Escribir tratamientos solo con `preview_treatment()`, `create_treatment()`, `mark_dose()`, `correct_dose()`, `finish_treatment()` y `void_treatment()` (tutor vigente, `SECURITY DEFINER`, `search_path` vacío); leer con cualquier vínculo vigente | Implementada (hito 3, PR A) | Precisión 1 |
| Una toma ya registrada no se vuelve a marcar en silencio: error `PT409` y dosis extra solo con confirmación; corregir guarda la versión anterior; terminar cancela las tomas futuras | Implementada (hito 3, PR A) | Doc. 17 §2 |

## Terminado

- **Paso 1 — Cimientos:** reglas automáticas (TypeScript estricto, límites de importación entre capas, Stylelint que solo admite tokens), tokens base y semánticos, capas de estilos, primitivas de maquetación (`Stack`, `Cluster`, `Grid`, `Container`), textos en `es-MX`, manifest de la PWA, Inicio con el estado honesto de la alfa y CI.

- **Paso 1b — Componentes atómicos:** Button, Input, Select, RadioGroup, Card, FormField, Alert, EmptyState e iconos de estado, cada uno con su ficha. Catálogo interno en claro y oscuro. Pruebas de accesibilidad automáticas (axe en móvil y escritorio, ambos temas), foco visible y campos con error.

- **Paso 2 — Base de datos y permisos:** tablas `parties`, `care_groups`, `taxa`, `animals` y `bonds`; RLS en todas; `create_animal()`; alta automática de la parte al crear la cuenta (metadatos saneados, zona IANA validada); 60 pruebas pgTAP (acceso cruzado, columnas protegidas, datos inválidos, vínculos vencidos o finalizados, privilegios de funciones) y lint del esquema en la CI. **Aplicada al proyecto de desarrollo el 22 nov 2026** (verificado: 5 tablas con RLS, 34 taxones, Advisors sin errores).

- **Paso 3 — Inicio de sesión:** crear cuenta con verificación de correo, entrar, salir, recuperar y cambiar contraseña; zona horaria tomada del navegador; página protegida mínima (`/mis-mascotas`); cabecera según la sesión; correos en español listos para cuando haya SMTP propio. Pruebas de navegador contra Supabase local con correo de prueba (Mailpit), incluidas en la CI. Auth del proyecto de desarrollo y variables de Vercel configuradas el 22 nov 2026; cuenta real probada en producción ese mismo día.

- **Pasos 4 y 5 — Mis mascotas y registrar mascota:** lista de los animales activos (nombre, especie y edad aproximada) con estado vacío «Agrega a tu primera mascota»; alta en una sola página con nombre y especie obligatorios (botones rápidos, lista completa por grupo de cuidado, «Otro animal» y «No estoy seguro de la especie exacta») y datos opcionales (sexo, fecha de nacimiento exacta, por mes o por año, esterilizado); errores por campo que conservan lo escrito; aviso al volver a la lista. Nuevos componentes `Checkbox` y `ButtonLink`. Pruebas: alta mínima y completa, errores (también fecha futura), otra cuenta no ve el animal ni con su identificador, axe en claro y oscuro, y reglas de edad.

- **Paso 6 — Perfil y edición:** perfil con especie, edad, nacimiento tal como se registró («Nació en marzo de 2023»), sexo y esterilizado; lo no registrado dice «Sin registrar» con enlace para completarlo. Edición con el mismo formulario del alta, precargado; aviso «Cambios guardados». Pruebas: perfil, edición (también cambiar precisión de fecha y cancelar), errores, otra cuenta recibe «No encontramos este animal» en perfil y edición, y un UPDATE forzado con su sesión no cambia nada; axe en claro y oscuro.

- **Paso 7 — Foto opcional:** agregar, cambiar y quitar la foto desde el perfil; miniatura en la lista. Migración `20261201000000_foto_animal.sql` (columna `photo_path` con regla de pertenencia, bucket privado y sus políticas). 17 pruebas pgTAP nuevas (77 en total) y pruebas de navegador: la foto guardada no trae metadatos, la anterior se borra, archivos inválidos se rechazan y otra cuenta no puede ver, firmar, descargar, subir ni borrar. Migración aplicada a desarrollo.

- **Diseño «Paw Light» (provisional, aprobado en maqueta 2026-12-16):** paleta tinta/violeta/ámbar/teal/marfil, Bricolage Grotesque + Quicksand, iconos Lucide; barra lateral en escritorio y barra inferior en móvil (lo futuro marcado «Pronto»/«Futuro», sin datos inventados); bienvenida, entrar y crear cuenta en tinta; tarjetas de mascota con foto y panel difuminado; perfil con foto curva, aviso de datos pendientes y bloques; editar con avatar; registrar por pasos (la mascota se guarda al terminar el paso 3, el paso 4 es la foto opcional) y pantalla «¡Listo!». Sin migraciones.
- **Escritorio (aprobado 2026-12-16):** bienvenida en dos columnas; entrar y crear cuenta partidas (panel de tinta + tarjeta blanca, clase `toneInkCompact`); «Mis mascotas» vacío, entrada de registrar, foto, editar (avatar a la izquierda) y «¡Listo!» en tarjetas junto a la barra lateral. Al editar, sexo y esterilización van antes del nacimiento.
- **Publicidad (aprobada 2026-12-16):** solo banners de imagen (12:5 y 3:2) con etiqueta «Publicidad», en Inicio (arriba y columna derecha en escritorio), al final del perfil y en «Mis mascotas» vacío; nunca en formularios ni en «¡Listo!»; sin opción de pago para quitarlos. `src/features/ads/campaigns.ts` está vacío: sin campaña se ve el anuncio propio «Anúnciate aquí» (ámbar o teal, botón a `ADS_CONTACT_EMAIL`, hoy un correo de ejemplo), para tener en cuenta su tamaño; las campañas reales esperan a definir su origen y un plan comercial de Vercel.
- **Editor para encuadrar la foto (aprobado en maqueta 2026-12-17):** al elegir la foto se abre un editor con recorte cuadrado (arrastrar, pellizcar, rueda, deslizador de 1× a 4×, girar 90°, restablecer, elegir otra, teclado) y vista previa en tarjeta, perfil y círculo; mismo editor en el paso 4 del alta y al cambiar la foto. El recorte se hace en el navegador con `<canvas>`, sin dependencias; el servidor sigue quitando los metadatos con sharp. Si el navegador no puede abrir la foto se envía como antes, centrada, con un aviso. La foto guardada se puede **reencuadrar** después: cada foto guarda también `original.webp` (completa, orientada, ≤ 2048 px, sin metadatos) y el servidor recorta el cuadrado elegido con sharp. Migración `20261217000000_foto_original.sql` (solo admite el nombre `original.webp` en la ruta; no toca datos). Las fotos anteriores se reencuadran desde la grande.
- **Pantalla de foto ordenada (maqueta sección 11, aprobada 2026-12-17):** con foto guardada, la foto actual grande y cuadrada arriba (a la izquierda en escritorio) y una lista de acciones: Reencuadrar, Elegir otra foto y Quitar foto. «Guardar foto» solo aparece dentro del editor. En escritorio, la pantalla va en una tarjeta también fuera del alta.
- **Menos texto repetido (2026-12-17):** las tarjetas de Mis mascotas en Inicio ya no muestran la especie y la edad va solo en años («8 años»); el perfil ya no repite «especie · edad» bajo el nombre (la edad está en su bloque).

- **Hito 2, PR A — Base del expediente:** migración `20261218000000_expediente_salud.sql` (solo aditiva): tablas `health_records`, `health_record_vaccines`, `health_record_weights` y `health_record_versions` con RLS; funciones de registrar, corregir y anular; fechas parciales normalizadas y nunca futuras; peso con unidad original y en gramos. 41 pruebas pgTAP nuevas (119 en total): acceso cruzado, vínculo terminado, validaciones, escritura directa prohibida y versiones inmutables.
- **Hito 2, PR B — Registrar:** botón «Registrar» en el perfil con hoja «¿Qué quieres registrar?» (Tratamiento y Documento marcados «Pronto»); formularios de vacuna (nombre libre con sugerencias por especie, fecha exacta, mes o año, próxima fecha solo si la indicó el veterinario), peso (kg, g o lb, fecha de hoy por defecto, cómo se pesó) y nota. Nuevos controles propios `Combobox` y `Textarea`. 3 pruebas de navegador nuevas (guardado, errores que conservan lo escrito, otra cuenta sin acceso).
- **Hito 2, PR C — Consultar:** el perfil muestra el Resumen de salud (próxima vacuna indicada por el veterinario, última vacuna, último peso y última nota; lo anulado no cuenta) con pestañas Resumen/Historial que cambian el contenido en el mismo perfil (sin otra página); Historial por mes con filtros; lápiz y cámara sobre la foto (sin botones Editar/Foto abajo); detalle con procedencia y versiones anteriores; corregir (versión nueva) y anular con motivo; peso con gráfica desde 3 pesos y tabla. 3 pruebas de navegador nuevas, con acceso cruzado.
- **Hito 2, PR D — Inicio y escritorio:** «Próximos cuidados» de Inicio deja de ser FUTURO y muestra las próximas vacunas que indicó el veterinario, de todas las mascotas (máximo 3, solo dentro de la app, sin avisos por correo); en móvil va justo debajo de Mis mascotas. Perfil en escritorio rediseñado (foto cuadrada en una columna fija, banner chico de 360 × 150 debajo, Editar y Foto junto al nombre, cuatro datos en fila, «Registrar» junto a las pestañas y el Resumen en dos columnas). Regla nueva: todo entra y sale con animación (pantallas, tarjetas en cascada, hojas, ventanas, listas, avisos, esqueletos, botones; la pestaña activa se desliza); tokens `--motion-*` y `styles/motion.css`; con «reducir movimiento», solo fundidos. Hito 2 terminado.

- **Hito 3, PR A — Base de tratamientos:** migración `20261221000000_tratamientos.sql` (solo aditiva): tablas `treatments`, `treatment_doses` y `treatment_dose_versions` con RLS; cálculo de la pauta en la base (vista previa sin guardar y activación con todas sus tomas); marcar administrada u omitida, dosis extra con confirmación, corregir y deshacer con versiones, terminar y anular. 51 pruebas pgTAP nuevas (170 en total): pautas, horario de verano, validaciones, acceso cruzado, vínculo terminado y escritura directa prohibida. Sin pantallas.
- **Hito 3, PR B — Crear y consultar tratamientos:** «Registrar → Tratamiento» en 5 pasos (medicamento con aviso si ya hay uno activo igual; dosis y vía; cada N horas, varias veces al día o ciertos días con horas editables; inicio y fin por días o fecha; revisión calculada por la base antes de activar). Perfil con 3 pestañas (Resumen, Cuidados, Historial; la pastilla se desliza) y tarjeta de tratamientos activos en el Resumen. Detalle con avance y tomas, «Cambiar horario» (termina el actual y crea uno nuevo con los datos llenos), «Terminar» con confirmación y archivo .ics con las tomas que faltan (alerta a la hora, UID por toma). Sin migraciones. Prueba e2e `tratamientos.spec.ts`.
- **Hito 3, PR C — Agenda:** pestaña «Agenda» de la barra (ya no «Pronto»). Hoy por mañana, tarde y noche (vacunas indicadas para hoy arriba) y Próximos 14 días agrupados por día y tratamiento, con «último día de…». Filtro «Todas / una mascota» que se conserva entre pestañas y queda en la dirección. Marcar «Administrada» (con Deshacer), «Omitir» con motivo y nota, «Corregir» (guarda versión) y aviso «ya registrada» con opción de dosis extra. En escritorio, Hoy y Próximos lado a lado. Sin migraciones. Prueba e2e `agenda.spec.ts`.
- **Hito 3, PR D — Inicio y escritorio:** «Próximos cuidados» de Inicio empieza por las tomas pendientes de hoy (máximo 2, «Pendiente desde» si ya pasó la hora) y enlaza a la Agenda; la Agenda en escritorio suma los tratamientos activos de todas las mascotas bajo Próximos. Sin migraciones. **Hito 3 terminado.**
- **Raza, señas y microchip (maqueta aprobada 2026-12-22):** tres datos opcionales al registrar, en Editar y en el perfil. La raza va en el paso 1 con sugerencias según la especie («Variedad» en aves, reptiles y peces; no se pregunta en «Otro animal»); señas y microchip van en un paso 4 nuevo que se puede omitir, y la foto pasa al 5. El microchip admite 15 dígitos, o 9 o 10 caracteres si es antiguo; repetido entre los animales de la persona solo avisa, y nunca se revela si otra cuenta ya lo registró (doc. 7). Migración `20261222000000_raza_senas_microchip.sql` (solo agrega columnas y tres parámetros opcionales a `create_animal()`), 20 pruebas pgTAP nuevas.

- **Cumpleaños, galería y carrusel (maqueta aprobada 2026-12-22):** el día del cumpleaños (cada mes el primer año, o el aniversario de «Llegó a casa el…» si no se sabe cuándo nació) se abre una pantalla con la foto al centro, confeti según la especie y la opción de tomar una foto, que se guarda en su galería; tarjeta en Inicio ese día y hasta 7 después. Perfil: pestaña «Fotos» (cumpleaños, primer año, más fotos) y la foto es un carrusel cuando hay más de una, con «Usar como principal». Se abre sola una vez por dispositivo. Migración `20261223000000_fotos_y_festejos.sql` (solo aditiva). 24 pruebas pgTAP nuevas (214 en total con las de identidad) y pruebas `festejos.spec.ts` y `festejos-reglas.spec.ts`. Falta: collage por años (después) y pedir la fecha de llegada en el registro.
- **Agregar fotos más fácil (maqueta aprobada 2026-12-22):** botón «Agregar foto» junto a la foto del perfil y arriba en la pestaña «Fotos»; abre directo la cámara o las fotos, pasa al editor y regresa a la galería con la foto marcada «Nueva». «Foto» pasa a ser «Ajustar foto» (reencuadrar o quitar la que se está viendo). Sin migraciones.

## Pendiente (en orden)

1. **Antes de la alfa:** SMTP propio con Resend (requiere dominio verificado), activar las plantillas en español en local y en el proyecto remoto.
2. **Paso 8:** cierre (accesibilidad manual, lista del doc. 20 §19).

## Fuera del primer hito

Identificadores externos (placa QR, código de refugio) y detección de microchips entre cuentas, documentos (hito 4), comunidad, adopciones, publicidad, GPS, LunaPay, *service worker* y modo sin conexión.
