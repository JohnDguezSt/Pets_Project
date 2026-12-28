import { Wave, type WaveShape } from "@/features/shell/Wave";
import styles from "./ColorPicker.module.css";

/** En computadora la colina nace entre el menú de Cuenta y el contenido, y llega a la orilla. */
const shapes = [
  {
    size: "phone",
    width: 360,
    height: 330,
    back: "M0 206C60 160 130 168 200 196S310 224 360 182V312C300 336 240 306 170 314S50 336 0 312Z",
    front: "M0 236C70 196 140 206 214 224S320 246 360 214V304C300 328 240 298 170 306S50 328 0 304Z",
  },
  {
    size: "tablet",
    width: 820,
    height: 560,
    back: "M0 340C140 260 320 280 480 328S700 370 820 290V500C700 540 540 494 380 504S120 540 0 506Z",
    front: "M0 390C140 320 330 340 490 378S710 410 820 346V486C700 526 540 480 380 490S120 526 0 492Z",
  },
  {
    size: "desktop",
    width: 880,
    height: 560,
    back: "M0 392C0 296 210 206 470 262S750 300 880 220V470C740 516 600 462 420 476C200 496 0 494 0 392Z",
    front: "M30 400C30 326 250 282 480 322S760 350 880 290V454C740 500 600 446 420 460C230 476 30 472 30 400Z",
  },
] as const satisfies readonly WaveShape[];

/** La colina de Colores, siempre en su tono normal: aquí se elige color, no se ve la hora. */
export function ColorsHill() {
  return (
    <div className={styles.hill} data-sky="afternoon">
      <Wave shapes={shapes} />
    </div>
  );
}
