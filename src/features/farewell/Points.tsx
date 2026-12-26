import { Icon, type IconName } from "@/design-system/icons";
import styles from "./Points.module.css";

/** Lo que va a pasar, punto por punto; `icons`, uno para cada punto. */
export function Points({ items, icons }: { items: readonly string[]; icons?: readonly IconName[] }) {
  return (
    <ul role="list" className={styles.points}>
      {items.map((item, index) => (
        <li key={item}>
          <Icon name={icons?.[index] ?? "check"} />
          {item}
        </li>
      ))}
    </ul>
  );
}
