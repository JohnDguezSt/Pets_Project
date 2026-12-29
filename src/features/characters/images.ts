/**
 * Los personajes que ya tienen imagen (public/personajes, 640 × 728 y con el
 * mismo corte recto abajo). Al agregar una, medirla y sumarla aquí: sale sola en
 * las mascotas que le tocan. Medidas en partes del ancho: cabeza (izquierda y
 * derecha), base (izquierda y derecha) y alto sobre el corte.
 */
export const characterImages: Readonly<Record<string, readonly [number, number, number, number, number]>> = {
  "perro-paradas-miel": [0.127, 0.883, 0.056, 0.952, 0.977],
  "perro-paradas-negro": [0.123, 0.883, 0.056, 0.953, 0.988],
  "perro-paradas-fuego": [0.128, 0.883, 0.056, 0.952, 0.998],
  "perro-paradas-chocolate": [0.105, 0.895, 0.056, 0.952, 1.012],
  "perro-paradas-blanco": [0.127, 0.881, 0.056, 0.952, 0.981],
  "perro-paradas-gris": [0.103, 0.881, 0.056, 0.952, 1.0],
  "perro-paradas-manchado": [0.127, 0.881, 0.056, 0.952, 0.991],
  "perro-caidas-miel": [0.016, 0.988, 0.056, 0.952, 0.883],
  "perro-caidas-negro": [0.017, 0.988, 0.056, 0.953, 0.883],
  "perro-caidas-fuego": [0.017, 0.988, 0.056, 0.952, 0.883],
  "perro-caidas-chocolate": [0.03, 0.969, 0.056, 0.952, 0.888],
  "perro-caidas-blanco": [0.016, 0.988, 0.056, 0.952, 0.883],
  "perro-caidas-gris": [0.016, 0.988, 0.056, 0.952, 0.883],
  "perro-caidas-manchado": [0.016, 0.988, 0.056, 0.952, 0.883],
  "perro-rizado-miel": [0.083, 0.919, 0.133, 0.864, 0.97],
  "perro-rizado-negro": [0.075, 0.925, 0.066, 0.933, 0.966],
  "perro-rizado-chocolate": [0.039, 0.959, 0.152, 0.847, 0.994],
  "perro-rizado-blanco": [0.05, 0.953, 0.148, 0.853, 0.961],
  "perro-rizado-gris": [0.067, 0.931, 0.153, 0.845, 0.958],
  "perro-barba-miel": [0.106, 0.892, 0.047, 0.956, 0.928],
  "perro-barba-negro": [0.098, 0.898, 0.056, 0.952, 0.917],
  "perro-barba-blanco": [0.111, 0.886, 0.047, 0.953, 0.92],
  "perro-barba-gris": [0.103, 0.895, 0.069, 0.933, 0.92],
  "perro-largo-miel": [0.009, 0.992, 0.058, 0.948, 0.917],
  "perro-largo-fuego": [0.013, 0.992, 0.056, 0.947, 0.912],
  "perro-largo-blanco": [0.011, 0.992, 0.048, 0.953, 0.908],
  "perro-largo-manchado": [0.014, 0.991, 0.055, 0.952, 0.914],
  "perro-husky-negro": [0.113, 0.889, 0.056, 0.953, 0.984],
  "perro-husky-gris": [0.106, 0.895, 0.062, 0.948, 0.984],
  "perro-husky-cobrizo": [0.091, 0.909, 0.058, 0.952, 0.992],
  "perro-pomerania-naranja": [0.023, 0.98, 0.027, 0.972, 0.83],
  "perro-pomerania-blanco": [0.023, 0.984, 0.042, 0.969, 0.856],
  "perro-pomerania-negro": [0.027, 0.975, 0.042, 0.963, 0.848],
  "perro-chato-leonado": [0.056, 0.944, 0.055, 0.953, 0.872],
  "perro-chato-negro": [0.067, 0.933, 0.05, 0.955, 0.87],
  "perro-chato-manchado": [0.055, 0.945, 0.055, 0.953, 0.877],
  "perro-caidas-negroblanco": [0.017, 0.988, 0.056, 0.953, 0.883],
  "perro-paradas-negroblanco": [0.128, 0.883, 0.056, 0.953, 1.003],
};

/** Lo que va debajo del corte (las patas que cuelgan), en partes del ancho. */
export const BELOW_CUT = 0.11875;

export const characterSrc = (name: string) => `/personajes/${name}.webp`;
