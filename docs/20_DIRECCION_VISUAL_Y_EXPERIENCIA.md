# 20. Dirección visual y experiencia (revisión 2.4)

[← Índice](00_INDICE.md) · Relacionado: [Sistema de diseño](16_FUNDAMENTOS_SISTEMA_DISENO_Y_FRONTEND.md) · [Arquitectura de información](09_ARQUITECTURA_INFORMACION.md) · [Cuidado personal](17_CUIDADO_PERSONAL_Y_BIENESTAR.md)

**Fecha:** 10 de noviembre de 2026 · **Estado:** dirección confirmada en sus principios; valores concretos pendientes.

Este documento **no crea otro sistema de diseño**. Es una capa de criterios que se traduce a los tokens y componentes del [doc. 16](16_FUNDAMENTOS_SISTEMA_DISENO_Y_FRONTEND.md) (§18) y sirve para evaluar cada pantalla (§19). No aprueba paleta, tipografía ni marca.

---

## 1. Personalidad visual **[CONFIRMADO]**

> **«Amigable en el trato, moderna en lo visual y responsable en su funcionamiento».**

La emoción viene de **los animales reales, la fotografía, la claridad y la experiencia de cuidado**, no de la decoración.

| Es | No es |
|---|---|
| Amigable | Infantil, cartoon, excesivamente *cozy* |
| Humana | Clínica, fría |
| Moderna | Futurista o experimental |
| Confiable | Corporativa o distante |
| Comprensible | Decorativa a costa de la claridad |
| Cuidada visualmente | Recargada |
| Profesional | Burocrática |
| Cercana | Melosa o condescendiente |

## 2. Principios

1. **El animal es el protagonista; la interfaz, el escenario.** La interfaz da marco y no compite con la foto.
2. **La función manda sobre la decoración.** Cada elemento visual debe explicar, orientar o identificar. Si solo adorna, se cuestiona.
3. **La urgencia se comunica con información, no con alarma.** Estado, fecha, zona y acción claros, sin rojos saturados, parpadeos ni signos de exclamación.
4. **Una identidad, muchos registros.** Los módulos se distinguen por **densidad, composición y tono**, no por paletas propias.
5. **Datos honestos.** Nada de porcentajes, medidores o gráficos sin fundamento real.
6. **La calma también es diseño.** Quien busca a su perro o da un medicamento necesita claridad, no estímulos.
7. **El trato es amigable en las palabras.** Tutear, ser directo y sin culpa; sin hablar «como mascota» ni usar diminutivos forzados.

## 3. Atributos deseados y cómo se reconocen

| Atributo | Se reconoce en |
|---|---|
| Amigable | Textos cercanos y directos; esquinas redondeadas consistentes; estados vacíos que orientan |
| Humana | Fotografías reales de animales; nombres de los animales visibles; lenguaje sin jerga |
| Moderna | Tipografía contemporánea; espacio generoso; pocas sombras; jerarquía limpia |
| Confiable | Consistencia; procedencia visible de los datos; avisos claros; ninguna promesa visual falsa |
| Comprensible | Una acción principal por pantalla; etiquetas visibles; iconos con texto en lo importante |
| Cuidada | Alineaciones, ritmo de espaciado y detalle en estados (carga, error, vacío) |
| Profesional sin ser corporativa | Sobria en expediente y tratamientos; cálida en Mis mascotas; nunca gris institucional |
| Cercana sin ser infantil | Ilustración moderada y ocasional; sin personajes con ojos grandes; sin patitas como adorno |

## 4. Antipatrones

| Antipatrón | Por qué se evita |
|---|---|
| Estética infantil o cartoon; personajes en todas las pantallas | Trivializa enfermedades, extravíos y adopciones; aleja a rescatistas y organizaciones |
| Paletas arcoíris; un color por módulo | Rompe la identidad y compite con los colores de estado |
| Patitas y corazones como decoración constante | Cliché del sector; resta significado a los iconos |
| Medidores de felicidad o salud | Datos inventados; contradicen la regla de no diagnosticar |
| Glassmorphism, *glow* y gradientes decorativos | Bajan el contraste y la legibilidad; envejecen rápido |
| Texto sobre fotografías sin garantía de contraste | Inaccesible y variable según la foto |
| Tarjetas gigantes que esconden información | Más desplazamiento y menos contenido útil |
| Corazones de favoritos, estrellas, «me gusta» o contadores de popularidad | Estética de red social o de tienda; en adopciones, convierte animales en producto |
| Deslizar para elegir (*swipe*) en adopciones | Adopción por impulso |
| Rojo pulsante, alertas animadas, contadores de urgencia | Ansiedad sin información; además, inaccesible |
| Formularios decorativos | Frenan a quien tiene prisa o estrés |

**Riesgo propio de las referencias:** las piezas de portafolio (como las diez de referencia) se ven bien porque usan **contenido ideal**: fotos perfectas, nombres cortos, pocos datos y texto gris claro de bajo contraste. El contenido real rompe esas composiciones: fotos borrosas, nombres largos, doce vacunas. Por eso la evaluación de mockups (§19) exige probar con **contenido real y extremo**.

## 5. Tabla «Sí / No»

| Sí | No |
|---|---|
| Interfaces limpias con jerarquía clara | Pantallas recargadas o experimentales |
| Fotografías reales como protagonistas | Fotos ficticias presentadas como casos reales; filtros sobre fotos de identificación |
| Tipografía contemporánea y legible | Fuentes infantiles o decorativas como base |
| Fondos neutros, ligeramente cálidos | Fondos saturados o de colores por sección |
| Un color de marca con personalidad y acentos moderados | Arcoíris; saturación en todas partes |
| Radios consistentes | Mezcla de esquinas rectas y muy redondeadas sin regla |
| Tarjetas funcionales | Tarjetas gigantes o anidadas en exceso |
| Iconos claros y con significado | Patitas para todo |
| Ilustraciones ocasionales y moderadas | Personajes caricaturescos constantes |
| Animaciones sutiles con propósito | Rebotes, confeti y parpadeos |
| Navegación familiar | Gestos ocultos como única forma de navegar |
| Estados vacíos honestos | Contenido de relleno o actividad simulada |
| Urgencia por información y estado | Urgencia por decoración alarmista |
| Adopción como proceso responsable | Precios, estrellas, corazones, carrito o *swipe* |
| Publicidad identificada y sobria | Anuncios que imitan casos o comunicados |
| Información crítica con texto e icono | Información crítica solo por color |

## 6. Criterios de color **[PROPUESTA; paleta PENDIENTE]**

### Estructura

| Papel | Criterio |
|---|---|
| **Neutros** | Base de casi toda la interfaz. Claros, ligeramente cálidos; en modo oscuro, profundos y no negro puro |
| **Marca (1, máximo 2)** | Identidad y acciones principales. Debe transmitir cercanía y confianza |
| **Acento** | Uso selectivo: destacar un elemento puntual, nunca grandes superficies |
| **Semánticos** | Error, advertencia, éxito e información. **Reservados a estados** |
| **Categorías de evento** | Si se usan, de baja saturación, pocas y siempre acompañadas de icono y texto |

**Proporción orientativa:** los neutros dominan; la marca aparece en acciones e identidad; los semánticos solo donde hay un estado. No es una fórmula fija.

### Reglas

- **El tono de marca debe alejarse de los tonos semánticos.** Si la marca se parece al verde de éxito, al rojo de error o al ámbar de advertencia, se confunden la acción principal y el estado. Es el criterio principal para elegir la paleta.
- **Urgencia médica y beneficio comercial nunca comparten color.** La urgencia usa los semánticos con texto; lo comercial usa neutros con la etiqueta «Patrocinado» o «Beneficio», sin acento de marca ni semánticos.
- **Los casos urgentes** (extravío, donador de sangre) no se pintan de rojo: llevan una etiqueta de estado con icono y texto, y la foto es la protagonista.
- **Los módulos no tienen paleta propia.** Se diferencian por densidad, composición y contenido (§14).
- **Nunca se aplican filtros, tintes ni superposiciones de color** a las fotos de identificación (casos, expediente): alteran el color del pelaje, que es un dato para reconocer al animal.
- **Contraste mínimo (WCAG 2.2 AA):** 4.5:1 para texto normal, 3:1 para texto grande y para componentes de interfaz y el indicador de foco. Se comprueba **en ambos temas**.

## 7. Tipografía **[PROPUESTA; familia PENDIENTE]**

### Criterios para elegir la familia

| Criterio | Por qué |
|---|---|
| Sans serif contemporánea, con altura de x generosa y aperturas abiertas | Legibilidad en pantallas pequeñas |
| **Caracteres inconfundibles**: `1`, `l` e `I`; `0` y `O`; `5` y `S` | En una dosis o en un número de microchip, confundirlos es un error grave |
| **Cifras tabulares** (todas del mismo ancho) | Alinean dosis, horarios, pesos y montos en tablas y listas |
| Español completo: tildes, ñ, ¿ ¡ | Idioma de lanzamiento |
| Variable o con al menos 4 pesos (regular, medio, semibold, bold) | Jerarquía sin cambiar de familia |
| Buen rendimiento en tamaños pequeños | Listas densas, metadatos, gráficas |
| Licencia que permita alojarla en el proyecto | Rendimiento, privacidad y continuidad |
| Personalidad equilibrada: algo de calidez en las formas, sin ser redondeada ni juguetona | Coherencia con «cercana sin ser infantil» |

**Recomendación:** **una sola familia** con varios pesos. Una segunda para títulos solo si la marca lo justifica.

### Jerarquía orientativa

| Rol | Uso | Tamaño orientativo | Peso | Altura de línea |
|---|---|---|---|---|
| Título de pantalla | Uno por vista | 24–32 px (fluido con `clamp()`) | Semibold o bold | 1.2 |
| Título de sección | Bloques | 20–24 px | Semibold | 1.25 |
| Subtítulo | Tarjetas, grupos | 17–18 px | Semibold | 1.3 |
| Cuerpo | Texto general | **16 px (1 rem) mínimo** | Regular | 1.5 |
| Cuerpo destacado | Datos clave | 16 px | Medio o semibold | 1.5 |
| Etiqueta | Campos y botones | 14–16 px | Medio | 1.3 |
| Metadato | Fechas, autor, procedencia | **14 px mínimo** | Regular | 1.4 |
| Dato numérico | Dosis, pesos, montos, horarios | Según contexto | Medio, **cifras tabulares** | — |

**Reglas:**
- Las dosis y los horarios nunca van en peso ligero ni en tamaño de metadato.
- Sin mayúsculas sostenidas en textos largos.
- Ancho de lectura de 60–75 caracteres en textos corridos (comunicados, ayudas).
- Los tamaños en `rem` respetan el ajuste de texto del usuario.

## 8. Fotografía

| Regla | Detalle |
|---|---|
| **Real y propia** | Fotos del animal subidas por su responsable. Nunca imágenes generadas ni de banco presentadas como casos o animales reales |
| **Identificable** | Recorte con punto focal elegido por el usuario; foto completa disponible al abrirla ([doc. 10 §7](10_MODELO_DE_CASOS.md#7-fotografías)) |
| **Sin filtros** | Ni tintes, ni desenfoques decorativos, ni superposiciones de color en fotos de identificación |
| **Proporciones fijas por uso** | Tarjetas 4:3; avatar 1:1; detalle en proporción original. Valores **[PENDIENTE]** como tokens (§18) |
| **Texto fuera de la foto** | La información va **debajo o al lado** de la imagen, no encima. Si alguna vez va encima, con un fondo que garantice contraste |
| **Sin foto** | Marcador neutro con icono de la especie o del grupo; nunca una ilustración simpática que parezca el animal |
| **Dignidad** | En rescates o maltrato, sin imágenes gráficas en tarjetas. Si una foto puede ser sensible, se muestra con aviso y se abre a voluntad |
| **Accesibilidad** | Texto alternativo sugerido a partir de los datos (especie, color, señas), editable |
| **Demo conceptual** | Fotos con permiso, marcadas como demostración; ningún caso urgente simulado ([doc. 8 §4](08_ACTUALIZACION_PLAN_MAESTRO.md#4-alianzas-y-demostración-comercial)) |

## 9. Ilustración

| Regla | Detalle |
|---|---|
| **Secundaria** | Solo en onboarding, estados vacíos, ayuda, educación y mensajes especiales |
| **Nunca en flujos críticos** | Ni en tratamientos, ni en reportes de extravío, ni en devoluciones o incidencias |
| **Estilo** | Contemporáneo, formas simplificadas, colores tomados de los tokens. Sin ojos enormes, sin expresiones exageradas y sin personajes recurrentes que dominen la marca |
| **Multiespecie** | Cuando represente animales, no solo perros y gatos |
| **Prescindible** | Un estado vacío puede funcionar solo con texto e icono. La ilustración se añade si aporta, no por norma |
| **Tono en momentos delicados** | Fallecimiento, devolución o rechazo: sin ilustración o con una muy sobria |

## 10. Iconografía

| Regla | Detalle |
|---|---|
| Un solo conjunto | Trazo y esquinas coherentes con los radios de la interfaz; tamaños como tokens |
| Significado antes que decoración | Cada icono representa una acción u objeto concreto |
| **Patitas** | Reservadas, como máximo, a la marca o a «Mis mascotas». No para acciones genéricas |
| **Corazón** | No se usa para «favoritos» en adopciones ni casos. Para guardar, un icono de marcador |
| Con texto | En la navegación principal y en acciones importantes, siempre con etiqueta visible |
| Estados | Icono + texto + color, nunca solo color |
| Especies | Iconos genéricos y respetuosos; un icono de grupo cuando la especie no tenga uno propio |

## 11. Composición

- **Una acción principal por vista**, claramente destacada; las secundarias, con menos peso.
- **Contenido antes que contenedores:** el animal, el estado y la próxima acción arriba; los metadatos después.
- **Ritmo de espaciado** basado en la escala de tokens; separación de secciones mayor que la de elementos dentro de una sección.
- **Dos densidades [PROPUESTA]**, como modos de los tokens de espaciado, no como sistemas distintos:
  - **Cómoda:** Inicio, Mis mascotas, adopciones.
  - **Compacta:** expediente, historial, herramientas de organizaciones, administración.
- **Alineación a una rejilla**; nada flotando sin relación.
- **Estados siempre diseñados:** carga, vacío, error, sin conexión y contenido excesivo.

## 12. Tarjetas y superficies

| Tipo de tarjeta | Uso | Reglas |
|---|---|---|
| **Con foto** | AnimalCard, CaseCard, adopciones | Foto 4:3 arriba, información debajo; nombre, especie, estado y una acción. Sin texto sobre la foto |
| **De datos** | Expediente, tratamientos, gastos | Sin foto o con miniatura; jerarquía tipográfica; cifras tabulares |
| **De tarea** | Centro de cuidados | Compacta; nivel de importancia con icono y texto; acción directa |
| **Patrocinada** | Publicidad y beneficios | Mismo radio y estructura base; etiqueta obligatoria; superficie neutra; sin acentos de marca ni semánticos |
| **Comunicado oficial** | Comunicados | Distinguible de la publicidad por su etiqueta y su estructura, no por un color llamativo |

**Superficies:**
- Pocas capas: página, tarjeta y superposición.
- Evitar tarjetas dentro de tarjetas más allá de un nivel.
- En zonas densas se prefieren bordes sutiles a las sombras; las sombras se reservan para lo que flota (menús, diálogos).
- **Radios:** pequeños en controles, medios en tarjetas, completos solo en etiquetas y avatares. Valores **[PENDIENTE]**.
- Sin glassmorphism en superficies con contenido.

## 13. Motion y microinteracciones

| Regla | Detalle |
|---|---|
| Propósito | Retroalimentación (se guardó), continuidad (de lista a detalle) u orientación (qué cambió) |
| Duración | Breve (aprox. 100–250 ms) con los tokens de movimiento |
| **Sin movimiento en lo urgente** | Nada parpadea ni pulsa en casos urgentes ni en tomas pendientes |
| **Sin celebraciones en lo médico** | Registrar una toma muestra una confirmación clara, no confeti |
| Logros | Reconocimiento discreto y descartable ([doc. 17 §10](17_CUIDADO_PERSONAL_Y_BIENESTAR.md#10-logros-y-motivación-positiva)) |
| Carga | Esqueletos sobrios; la animación se desactiva con movimiento reducido |
| Movimiento reducido | Las duraciones se acercan a cero; las transiciones se sustituyen por cambios directos |
| Momentos delicados | Fallecimiento, devolución, rechazo: sin animación |

## 14. Dirección visual por módulo

Misma identidad; cambian la **densidad**, el **protagonismo de la foto** y el **tono**.

| Módulo | Densidad | Foto | Color | Tono | Particularidades |
|---|---|---|---|---|---|
| **Inicio comunitario** | Cómoda | Alta en casos | Neutro + estados | Activo, útil, cercano | Tarjetas con foto, zona aproximada y acción clara. Sin métricas de popularidad. Bloques finitos ([doc. 9](09_ARQUITECTURA_INFORMACION.md#3-inicio-comunitario)) |
| **Mis mascotas** | Cómoda | **Máxima**: el animal es el protagonista | Marca con más presencia que en otras secciones | El más expresivo y cálido | Resumen y próximos cuidados primero; el resto en secciones. No mostrar todo de golpe |
| **Expediente y tratamientos** | **Compacta** | Mínima | Neutro + semánticos estrictos | Sobrio, preciso | Estados de toma inequívocos (icono + texto); errores de captura muy claros; cifras tabulares; la estética nunca compite con la pauta |
| **Reportes de extravío y encontrados** | Cómoda en la ficha; formulario muy simple | Alta | Neutro + estado | Calmado, directo | Urgencia por estado, fecha y zona. Formularios por pasos, campos grandes, sin decoración |
| **Adopciones** | Cómoda | Alta | Neutro + marca | Responsable, cálido | Quién gestiona, requisitos y cómo solicitar, visibles. Sin precios, corazones ni *swipe* |
| **Organizaciones** | **Compacta** | Miniaturas | Neutro + estados | Práctico | Orientado a tareas; tablas en escritorio y listas en móvil; estados claros |
| **Publicidad y aliados** | Según la ubicación | La del anunciante, contenida | Neutro | Comercial, identificado | Nunca compite con casos urgentes ni imita comunicados |
| **Comunicados** | Cómoda | Opcional | Neutro | Institucional y cercano | Etiqueta oficial; ancho de lectura cómodo |
| **Fallecimiento y archivo** | Cómoda | La foto como recuerdo | Muy neutro | Sereno | Sin logros, celebraciones ni animaciones |

## 15. Adaptaciones por dispositivo

| Dispositivo | Criterios |
|---|---|
| **Móvil vertical** | Navegación inferior con etiquetas; acciones principales al alcance del pulgar; una columna; tarjetas con foto a todo el ancho; formularios por pasos |
| **Móvil horizontal** | Cuidar la altura útil: cabeceras compactas y nada fijo que ocupe la pantalla |
| **Tablet** | Dos columnas o lista y detalle; riel de navegación lateral |
| **Escritorio** | Barra lateral; contenido con ancho máximo; lista y detalle simultáneos; tablas en herramientas de organización; Mis mascotas con la foto del animal más visible |
| **PWA instalada** | Respetar zonas seguras y barra de estado |

Las fotos usan las mismas proporciones en todos los dispositivos; cambia su tamaño, no el recorte.

## 16. Modo claro y oscuro

| Regla | Detalle |
|---|---|
| Diseñado, no invertido | El tema oscuro reasigna los tokens semánticos ([doc. 16 §2](16_FUNDAMENTOS_SISTEMA_DISENO_Y_FRONTEND.md#2-arquitectura-de-tokens)) |
| Neutros profundos | No negro puro; texto principal en blanco roto |
| Marca y semánticos | Versiones ajustadas de luminosidad y saturación para mantener el contraste sin deslumbrar |
| Elevación | Con superficies más claras, no con sombras |
| Fotografías | **Sin oscurecer ni teñir** las fotos de identificación |
| Ilustraciones y logos | Variantes por tema cuando haga falta |
| Verificación | Contraste y legibilidad comprobados en ambos temas antes de aprobar un componente |
| Predeterminado | Seguir la preferencia del sistema; elección manual disponible |

## 17. Reglas de accesibilidad visual

Complementan el [doc. 16 §7](16_FUNDAMENTOS_SISTEMA_DISENO_Y_FRONTEND.md#7-accesibilidad-como-requisito-estructural):

- Contrastes del §6 en ambos temas.
- Foco visible con al menos 3:1 frente a su entorno, sin depender solo del color.
- Objetivos táctiles: mínimo 24 × 24 px CSS; unos 44 px para acciones principales en móvil.
- Nunca solo color para estados, niveles de importancia o categorías.
- Sin texto sobre fotos sin contraste garantizado.
- Gráficas con etiquetas directas y tabla alternativa; sin depender del color para distinguir series.
- Movimiento reducido respetado.
- Diseño que soporte zoom al 200 % y reflujo al 400 % sin pérdida de contenido.
- Cuerpo de texto de al menos 16 px y metadatos de al menos 14 px.

## 18. Relación con el documento 16

| Esta dirección | Se traduce en (doc. 16) |
|---|---|
| Neutros cálidos, marca, acento y semánticos separados | Tokens base de color + tokens semánticos; validación de pares de contraste |
| Urgencia sin alarma; comercial sin acentos | Variantes de StatusPill y SponsoredCard; ningún token semántico disponible para publicidad |
| Dos densidades | **Nuevo:** modo de densidad sobre los tokens de espaciado (cómoda y compacta) |
| Proporciones de fotos | **Nuevo:** tokens de proporción de imagen (tarjeta, avatar) |
| Categorías de evento | Tokens de categoría de baja saturación, siempre con icono |
| Radios y superficies | Tokens de radio y elevación ya previstos; valores pendientes |
| Tipografía | Roles tipográficos semánticos ya previstos; añadir cifras tabulares como propiedad del rol «dato» |
| Motion | Tokens de duración ya previstos; regla de no animar lo urgente |
| Tarjetas por tipo | AnimalCard, CaseCard, SponsoredCard y similares, ya previstas; **no se crean componentes nuevos por estilo** |

## 19. Lista de evaluación de mockups

Se aplica a cada pantalla, en móvil y escritorio, en tema claro y oscuro, **con contenido real y con contenido extremo** (nombres largos, sin foto, muchos registros, ninguno).

**Tarea**
- [ ] ¿Se entiende la tarea principal en pocos segundos?
- [ ] ¿Hay una única acción principal claramente destacada?
- [ ] ¿Es comprensible sin explicación externa?

**Contenido y datos**
- [ ] ¿El animal es reconocible cuando corresponde, sin filtros sobre la foto?
- [ ] ¿Los datos son reales o tienen fundamento? ¿Hay porcentajes o medidores inventados?
- [ ] ¿Las dosis, horarios y montos son inequívocos (cifras tabulares, tamaño, peso)?
- [ ] ¿Se distingue lo declarado por el tutor de lo validado?
- [ ] ¿La urgencia se comunica con información y no con decoración?

**Identidad visual**
- [ ] ¿La jerarquía visual está clara?
- [ ] ¿Hay elementos decorativos innecesarios: patitas, corazones, gradientes, glass?
- [ ] ¿Evita parecer infantil, una red social o una tienda?
- [ ] ¿La publicidad está identificada y no compite con lo urgente ni imita comunicados?
- [ ] ¿Mantiene coherencia con las demás secciones?
- [ ] ¿Parece una herramienta confiable para cuidar animales?

**Robustez y responsive**
- [ ] ¿Funciona con mucho contenido?
- [ ] ¿Funciona con poco o ningún contenido, con un estado vacío honesto?
- [ ] ¿Se adapta a móvil, tablet y escritorio reorganizando, no solo encogiendo?

**Accesibilidad**
- [ ] ¿Contraste correcto en ambos temas?
- [ ] ¿Foco visible y orden lógico con teclado?
- [ ] ¿Ninguna información depende solo del color?
- [ ] ¿Objetivos táctiles suficientes?

**Mantenimiento**
- [ ] ¿Usa solo tokens semánticos y componentes existentes?
- [ ] Si introduce un componente nuevo, ¿está justificado por función y no por estilo?

## 20. Decisiones visuales pendientes

| Decisión | Depende de | Recomendación |
|---|---|---|
| Tono de marca (1, máximo 2) | Brief de marca | Elegirlo alejado de los semánticos; probarlo en ambos temas |
| Acento | Tono de marca | Uno, uso selectivo |
| Familia tipográfica | Criterios del §7 | Comparar 2 o 3 candidatas con contenido real: dosis, microchips, listas |
| Conjunto de iconos | Estilo de radios y trazo | Conjunto abierto adaptable; dibujar solo los propios del producto |
| Estilo de ilustración | Brief de marca | Pruebas en dos estados vacíos antes de generalizar |
| Valores de radios, sombras y densidades | Primeros componentes | Definir con Button, Card y FormField y probar |
| Proporciones de fotos | Pruebas con fotos reales | 4:3 y 1:1 como punto de partida |
| Nombre y logotipo | Brief de marca | Siguen pendientes desde el plan maestro |
| Paleta provisional de la demo | R22-9 | Neutra, declarada como provisional |

---

[← Índice](00_INDICE.md) · Relacionado: [Sistema de diseño](16_FUNDAMENTOS_SISTEMA_DISENO_Y_FRONTEND.md)
