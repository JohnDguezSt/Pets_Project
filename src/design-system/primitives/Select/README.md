# Select

**Propósito:** elegir una opción de una lista (más de 5–6). Con pocas opciones se prefiere RadioGroup, que las muestra todas.

**Propiedades:** `id`, `name`, `options` (opciones `{ value, label, disabled? }` o grupos `{ label, options }`), `value` o `defaultValue`, `onValueChange`, `placeholder`, `disabled`, `required`, `size` (`md` | `sm`).

**Comportamiento:** lista propia (maqueta, sección 13), nunca la del navegador. Se abre hacia donde haya espacio (abajo o arriba, izquierda o derecha) con `Popover`, y al abrir se centra en la opción elegida. El valor viaja en un campo oculto con `name`.

**Accesibilidad:** combobox de solo selección (WAI-ARIA APG). Teclado: ↑ ↓, Inicio, Fin, Re Pág, Av Pág, escribir para buscar (sin acentos), Enter/Espacio elige, Esc cierra. Dentro de `FormField`, que lo nombra con su etiqueta; fuera, con `aria-label`.

**Regla:** `<select>` nativo está prohibido por ESLint; usa este componente.
