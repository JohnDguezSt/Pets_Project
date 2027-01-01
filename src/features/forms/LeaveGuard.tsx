"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/design-system/primitives";
import { SheetFoot } from "@/features/documents/Sheet";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import styles from "./LeaveGuard.module.css";
import { hasUnsaved, leaveSafely, remember, setAsk } from "./unsaved";

/** Lo que se usa de la Navigation API, que TypeScript aún no trae. */
const entryIndex = () => (window as Window & { navigation?: { currentEntry?: { index: number } | null } }).navigation?.currentEntry?.index;

/** Un enlace que cambia de pantalla en esta pestaña. */
function changesPage(link: HTMLAnchorElement, event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (link.hasAttribute("data-stays") || link.hasAttribute("download") || (link.target && link.target !== "_self")) return false;
  const to = new URL(link.href, location.href);
  return to.protocol.startsWith("http") && (to.origin !== location.origin || to.pathname !== location.pathname || to.search !== location.search);
}

/**
 * «¿Salir sin guardar?» (pedido del responsable, 29 dic 2026): antes de que un
 * enlace, el menú, el botón de atrás, «Cancelar» o cerrar la página borren lo
 * que se escribió. Va una vez, en la plantilla de toda la app; las ventanas
 * preguntan desde `Sheet`.
 */
export function LeaveGuard() {
  const t = getMessages().ui.unsaved;
  const [open, setOpen] = useState(false);
  const leave = useRef<(() => void) | null>(null);

  useEffect(() => {
    setAsk((next) => {
      leave.current = next;
      setOpen(true);
    });
    /** La persona ya dijo que sí: el siguiente toque o regreso pasa sin preguntar. */
    let passing = false;
    /** Se está deshaciendo un regreso, para preguntar sin moverse de aquí. */
    let undoing: (() => void) | null = null;
    let here = entryIndex();
    let place = 0;

    const onTouch = () => {
      here = entryIndex();
      remember();
    };

    // En captura y en el documento: antes que React y que los enlaces de Next.
    const onClick = (event: MouseEvent) => {
      if (passing || event.button !== 0 || !(event.target instanceof Element)) return;
      const target = event.target.closest<HTMLElement>("a[href], [data-leaves]");
      if (!target || (target instanceof HTMLAnchorElement && !changesPage(target, event))) return;
      const scope = target instanceof HTMLAnchorElement ? document : (target.closest("dialog") ?? document);
      if (!hasUnsaved(scope)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      leaveSafely(scope, () => {
        passing = true;
        target.click();
        passing = false;
      });
    };

    // El botón de atrás no se puede detener: se regresa a donde estaba antes de que Next se entere.
    const onPopState = (event: PopStateEvent) => {
      if (undoing) {
        event.stopImmediatePropagation();
        const askNow = undoing;
        undoing = null;
        window.scrollTo(0, place);
        askNow();
        return;
      }
      const to = entryIndex();
      const steps = to !== undefined && here !== undefined && to !== here ? to - here : -1;
      if (passing || !hasUnsaved()) {
        passing = false;
        here = to;
        return;
      }
      event.stopImmediatePropagation();
      place = window.scrollY;
      undoing = () =>
        leaveSafely(document, () => {
          passing = true;
          history.go(steps);
        });
      history.go(-steps);
    };

    // Al cerrar o recargar solo puede preguntar el navegador, con sus palabras.
    const onUnload = (event: BeforeUnloadEvent) => {
      if (hasUnsaved()) event.preventDefault();
    };

    const touches = ["pointerdown", "keydown", "focusin", "beforeinput"] as const;
    for (const type of touches) document.addEventListener(type, onTouch, true);
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState, true);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      setAsk(null);
      for (const type of touches) document.removeEventListener(type, onTouch, true);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState, true);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, []);

  return (
    <PetSheet open={open} art="diary" title={t.title} onClose={() => setOpen(false)}>
      <p className={styles.text}>{t.text}</p>
      <SheetFoot>
        <Button
          variant="ghost"
          onClick={() => {
            setOpen(false);
            leave.current?.();
          }}
        >
          {t.leave}
        </Button>
        <Button onClick={() => setOpen(false)}>{t.stay}</Button>
      </SheetFoot>
    </PetSheet>
  );
}
