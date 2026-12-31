/** Sin animaciones: lo eligió la persona en Cuenta o lo pide su dispositivo (features/theme/motion.ts). En CSS, `:root[data-motion="off"]`. */
export const isStill = () => document.documentElement.dataset.motion === "off";
