import { Icon } from "@/design-system/icons";
import styles from "./Farewell.module.css";

/** Lo que va a pasar, punto por punto. */
export function Points({ items }: { items: readonly string[] }) {
  return (
    <ul role="list" className={styles.points}>
      {items.map((item) => (
        <li key={item}>
          <Icon name="check" />
          {item}
        </li>
      ))}
    </ul>
  );
}
