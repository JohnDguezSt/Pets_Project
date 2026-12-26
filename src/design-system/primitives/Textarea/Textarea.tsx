import type { TextareaHTMLAttributes } from "react";
import styles from "./Textarea.module.css";

/**
 * Texto de varias líneas con el mismo aspecto que Input (esquinas
 * redondeadas en lugar de píldora). Se usa dentro de FormField.
 * Con `count` (y `maxLength`) muestra dentro del campo lo que lleva escrito.
 */
export function Textarea({
  className,
  rows = 3,
  count,
  ...rest
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "style"> & { count?: number }) {
  const field = <textarea {...rest} rows={rows} className={className ? `${styles.textarea} ${className}` : styles.textarea} />;
  if (count === undefined) return field;
  return (
    <span className={styles.counted}>
      {field}
      <span className={styles.count}>
        {count}/{rest.maxLength}
      </span>
    </span>
  );
}
