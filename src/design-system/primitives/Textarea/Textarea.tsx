import type { TextareaHTMLAttributes } from "react";
import styles from "./Textarea.module.css";

/**
 * Texto de varias líneas con el mismo aspecto que Input (esquinas
 * redondeadas en lugar de píldora). Se usa dentro de FormField.
 */
export function Textarea({ className, rows = 4, ...rest }: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "style">) {
  return <textarea {...rest} rows={rows} className={className ? `${styles.textarea} ${className}` : styles.textarea} />;
}
