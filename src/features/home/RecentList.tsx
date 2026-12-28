import Link from "next/link";
import { Icon } from "@/design-system/icons";
import { Skeleton } from "@/design-system/patterns";
import type { RecentCare } from "./recent";
import styles from "./Rows.module.css";

/** «Hecho hace poco»: cada cuidado lleva a su registro o a su tratamiento. */
export function RecentList({ items }: { items: readonly RecentCare[] }) {
  return (
    <ul role="list" className={`${styles.list} enterList`} data-phone="3">
      {items.map((item) => (
        <li key={item.key}>
          <Link href={item.href} className={styles.row}>
            <span className={`${styles.art} grain`} aria-hidden="true">
              <Icon name={item.icon} />
            </span>
            <span className={styles.text}>
              <span className={styles.name}>{item.title}</span> {item.detail}
            </span>{" "}
            <span className={styles.when}>{item.when}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function RowsLoading() {
  return (
    <div className={styles.list} data-phone="3" aria-hidden="true">
      {[1, 2, 3, 4].map((row) => (
        <Skeleton key={row} className={styles.skeleton} />
      ))}
    </div>
  );
}
