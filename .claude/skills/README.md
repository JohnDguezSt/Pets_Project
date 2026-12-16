# Skills de Claude Code del proyecto

Copias locales, mínimas y revisadas. Se cargan solo en este repositorio (no hay instalación global, plugins, hooks ni dependencias npm).

| Skill | Origen | Commit fijado | Licencia |
|---|---|---|---|
| `ub-mode` | [unclebob/ub-mode](https://github.com/unclebob/ub-mode/tree/3da62bf3fcfd2034de41f30d920d2739e566171f) | `3da62bf3fcfd2034de41f30d920d2739e566171f` | MIT |
| `i-have-adhd` | [ayghri/i-have-adhd](https://github.com/ayghri/i-have-adhd/tree/658a9d0ff51e087300d864d8fa3569426337f997) | `658a9d0ff51e087300d864d8fa3569426337f997` | MIT |
| `ui-ux-pro-max` | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/425e9b04ff3f37abb03b75401cb1861e521681fa) (v2.15.0) | `425e9b04ff3f37abb03b75401cb1861e521681fa` | MIT |

## Qué se adaptó

- **ub-mode** (`/ub-mode`): sin push directo a `main` (todo va por PR con revisión), sin borrado de worktrees, sin herramientas externas `crapper`, `dryer`, `mutator` ni `uml-viewer`.
- **i-have-adhd** (`/i-have-adhd`, se apaga con "stop adhd mode"): solo `SKILL.md`. Sin hooks `SessionStart`, sin scripts, sin modo always-on. Se añadió la regla 11: nunca omitir advertencias de seguridad, RLS, privacidad, accesibilidad, acciones destructivas o deprecaciones.
- **ui-ux-pro-max**: `SKILL.md`, `references/`, `data/` y 5 scripts de Python solo con biblioteca estándar (`search.py`, `core.py`, `design_system.py`, `preview.py`, `reasoning_contract.py`). Se añadieron las restricciones del proyecto (sin Tailwind, estética, WCAG 2.2 AA, sin `--persist`/`--preview`/`--force` sin autorización).

## Qué no se copió

- Hooks, plugins, extensiones y CLI de npm de los tres repos.
- De ui-ux-pro-max: `validate_data.py`, `tests/` y 4 archivos de datos que solo usa el validador (`data-provenance.json`, `google-font-licenses.json`, `phosphor-icons-upstream.json`, `catalog-summary.json`).

## Revisión de seguridad (2026-12-15)

Revisión estática de los scripts copiados: no importan módulos de red (`urllib`, `requests`, `socket`), no ejecutan comandos (`subprocess`, `os.system`, `eval`, `exec`) y solo leen `data/`. Solo escriben archivos con `--persist`/`--preview` (en `--output-dir`, el directorio actual o un temporal), por eso esas opciones requieren autorización. El HTML de `--preview` enlaza Google Fonts al abrirse.

## Actualizar

No se actualizan solos. Para subir de versión: comparar el nuevo commit con el fijado, repetir la revisión, volver a aplicar las adaptaciones y abrir un PR.
