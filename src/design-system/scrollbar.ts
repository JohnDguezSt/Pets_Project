/**
 * Al abrir una ventana, base.css detiene la página y su barra de scroll
 * desaparece. Aquí se anota, justo antes, si la barra ocupaba espacio, para
 * conservar el hueco solo entonces. Va en el <head>: sirve para toda ventana.
 */
function watchDialogs() {
  document.addEventListener(
    "beforetoggle",
    (event) => {
      const root = document.documentElement;
      if (!(event.target instanceof HTMLDialogElement) || (event as ToggleEvent).newState !== "open") return;
      // Una ventana sobre otra: la página ya está detenida y la medida no sirve.
      if (!document.querySelector("dialog:modal")) root.toggleAttribute("data-scrollbar", window.innerWidth > root.clientWidth);
    },
    true,
  );
}

export const scrollbarScript = `(${watchDialogs.toString()})();`;
