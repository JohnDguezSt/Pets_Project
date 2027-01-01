import { Icon, type IconName } from "@/design-system/icons";
import styles from "./Points.module.css";

/** Lo que va a pasar, punto por punto; `icons`, uno para cada punto. `tiles`: en cuadros, dos por renglón. */
export function Points({ items, icons, tiles = false }: { items: readonly string[]; icons?: readonly IconName[]; tiles?: boolean }) {
  return (
    <ul role="list" className={tiles ? styles.tiles : styles.points}>
      {items.map((item, index) => (
        <li key={item}>
          <Icon name={icons?.[index] ?? "check"} />
          {item}
        </li>
      ))}
    </ul>
  );
}
