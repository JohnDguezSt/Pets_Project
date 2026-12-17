import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Límites entre capas (doc. 16 §3 y §9). Cada capa solo usa capas inferiores:
 * - design-system: no conoce el producto.
 * - domain: reglas puras, sin interfaz ni proveedores.
 * Si una importación rompe estas reglas, la CI falla.
 */
const productLayers = ["@/app/**", "@/features/**", "@/domain/**", "@/services/**", "@/server/**"];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Controles propios (maqueta, sección 13): nada con el aspecto del navegador.
    files: ["src/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXOpeningElement[name.name='select']",
          message: "Usa Select del sistema de diseño: la lista del navegador no sigue el diseño de la app.",
        },
        {
          selector: "JSXOpeningElement[name.name='datalist']",
          message: "Usa Select del sistema de diseño: la lista del navegador no sigue el diseño de la app.",
        },
        {
          selector:
            "JSXAttribute[name.name='type'][value.value=/^(date|datetime-local|month|week|time|color)$/]",
          message: "Usa DatePicker del sistema de diseño: el calendario del navegador no sigue el diseño de la app.",
        },
      ],
    },
  },
  {
    files: ["src/design-system/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: productLayers,
              message: "El sistema de diseño no puede importar lógica ni datos del producto.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/domain/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "react", message: "El dominio no depende de la interfaz." },
            { name: "react-dom", message: "El dominio no depende de la interfaz." },
          ],
          patterns: [
            {
              group: ["next", "next/**", "@/design-system/**", ...productLayers.filter((p) => p !== "@/domain/**"), "*.css"],
              message: "El dominio contiene reglas puras: sin interfaz, framework ni proveedores.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
