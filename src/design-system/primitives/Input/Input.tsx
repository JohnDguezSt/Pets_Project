import type { InputHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "../../icons";
import styles from "./Input.module.css";

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "style" | "size"> & {
  /** Icono decorativo a la izquierda (correo, candado, calendario…). */
  icon?: IconName;
  /** Control a la derecha, dentro del campo (p. ej. mostrar la contraseña). */
  end?: ReactNode;
};

/**
 * Campo de texto nativo en píldora. Se usa dentro de FormField, que le da
 * etiqueta, ayuda y error. El estado de error lo indica `aria-invalid`.
 */
export function Input({ type = "text", className, icon, end, ...rest }: InputProps) {
  const input = (
    <input
      {...rest}
      type={type}
      className={className ? `${styles.input} ${className}` : styles.input}
      data-has-icon={icon ? true : undefined}
      data-has-end={end ? true : undefined}
    />
  );
  if (!icon && !end) return input;
  return (
    <span className={styles.wrapper}>
      {icon ? <Icon name={icon} className={styles.icon} /> : null}
      {input}
      {end ? <span className={styles.end}>{end}</span> : null}
    </span>
  );
}

/** Clase del botón que va dentro del campo (mostrar contraseña). */
export const inputToggleClass = styles.toggle;
