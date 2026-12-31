/**
 * Lo que se escribió o eligió y aún no se guarda. No hay que conectar cada
 * formulario: se compara todo `<form>` a la vista con lo que tenía antes de que
 * la persona lo tocara. Los atributos cubren lo demás:
 *
 * - `data-draft="…"`: lo elegido que no está en un campo (una ventana sin `<form>`).
 * - `data-unsaved`: ya hay algo sin guardar (una foto, una hoja). Con el valor
 *   `closing-saves`, cerrar su ventana lo guarda: solo se pierde al salir de la pantalla.
 * - `data-free`: este formulario se puede dejar sin preguntar (entrar, contraseñas).
 * - `data-leaves`: un botón que cierra la ventana o sale: pregunta antes.
 * - `data-stays`: un enlace que abre algo aquí mismo: no pregunta.
 */
const TRACKED = "form:not([data-free]), [data-draft], [data-unsaved]";

/** Cómo estaba cada uno antes de tocarlo. */
const before = new WeakMap<Element, string>();

/** En una ventana cerrada, o en una pantalla que Next conserva oculta, no hay nada que perder. */
function isShown(one: Element, scope: ParentNode) {
  const closed = one.closest("dialog:not([open])");
  // La propia ventana por la que se pregunta puede acabar de cerrarse.
  return (!closed || closed === scope) && !one.closest('[style*="display: none"], [style*="display:none"]');
}

const tracked = (scope: ParentNode) => [...scope.querySelectorAll<HTMLElement>(TRACKED)].filter((one) => isShown(one, scope));

function contentOf(one: HTMLElement): string {
  const values: unknown[] = [one.dataset.draft];
  if (one instanceof HTMLFormElement) {
    for (const [name, value] of new FormData(one)) {
      if (!name.startsWith("$ACTION")) values.push([name, typeof value === "string" ? value : `${value.name} ${value.size}`]);
    }
  }
  // Lo que dice `data-draft` basta: sus campos aparecen y se van sin que nada cambie.
  if (one.dataset.draft) return JSON.stringify(values);
  // Lo escrito en un campo que no viaja solo, como «Agregar otra pregunta».
  for (const field of one.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([name], [type=file]), textarea:not([name])")) {
    values.push(field.value);
  }
  return JSON.stringify(values);
}

/** Mientras se guarda, salir no pierde nada. */
const isSaving = (one: Element) =>
  one instanceof HTMLFormElement && [...one.elements].some((field) => field instanceof HTMLButtonElement && field.type === "submit" && field.ariaBusy === "true");

/** Recuerda cómo está cada formulario a la vista, si aún no lo ha tocado. */
export function remember() {
  for (const one of tracked(document)) if (!before.has(one)) before.set(one, contentOf(one));
}

/** Lo que tiene ahora ya está guardado, o se descartó: se empieza a comparar otra vez. */
export function settle(scope: Element | null) {
  if (!scope) return;
  for (const one of [scope, ...scope.querySelectorAll(TRACKED)]) before.delete(one);
}

const unsavedIn = (scope: ParentNode) =>
  tracked(scope).filter((one) => {
    if (isSaving(one)) return false;
    if (one.dataset.unsaved === "closing-saves") return !(scope instanceof HTMLDialogElement);
    if (one.dataset.unsaved !== undefined) return true;
    const first = before.get(one);
    return first !== undefined && first !== contentOf(one);
  });

export const hasUnsaved = (scope: ParentNode = document) => unsavedIn(scope).length > 0;

/** Ventanas de las que se salió sin guardar: al volver a abrirlas, empiezan como al principio. */
const dropped = new WeakSet<Element>();
export const wasDropped = (dialog: Element) => dropped.delete(dialog);

type Ask = (leave: () => void) => void;
let ask: Ask | null = null;
/** La ventana que pregunta; hay una en toda la app (LeaveGuard). */
export function setAsk(next: Ask | null) {
  ask = next;
}

/** Sale de `scope` (una ventana o toda la pantalla); si se perdería algo, pregunta antes. */
export function leaveSafely(scope: ParentNode, leave: () => void) {
  const lost = unsavedIn(scope);
  if (!ask || lost.length === 0) return leave();
  ask(() => {
    for (const one of lost) {
      const dialog = one.closest("dialog");
      if (dialog) dropped.add(dialog);
    }
    leave();
  });
}
