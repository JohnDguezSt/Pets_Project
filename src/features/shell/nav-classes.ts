import styles from "./NavBar.module.css";

/** Clases para lo que va en el menú sin ser una sección (una constante de un módulo «use client» no llega al servidor). */
export const navLink = styles.link;
export const navText = `${styles.link} ${styles.text}`;
