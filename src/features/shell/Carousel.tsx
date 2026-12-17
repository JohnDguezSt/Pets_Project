"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./Carousel.module.css";

/**
 * Lista que se desliza a los lados (el estilo del deslizamiento lo pone
 * `className`) con puntos de paginación debajo. Los puntos solo indican la
 * posición: son decorativos y se ocultan a lectores de pantalla, porque la
 * lista se recorre con Tab y el lector ya anuncia sus elementos.
 * Si todo cabe sin deslizar (tableta y escritorio), no hay puntos.
 */
export function Carousel({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const listRef = useRef<HTMLUListElement>(null);
  const [pages, setPages] = useState(0);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const update = () => {
      const { scrollWidth, clientWidth, scrollLeft } = list;
      const count = clientWidth > 0 && scrollWidth > clientWidth + 1 ? Math.ceil(scrollWidth / clientWidth) : 0;
      const max = scrollWidth - clientWidth;
      setPages(count);
      setActive(count > 1 && max > 0 ? Math.round((Math.abs(scrollLeft) / max) * (count - 1)) : 0);
    };
    update();
    list.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(list);
    return () => {
      list.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  return (
    <>
      <ul ref={listRef} role="list" aria-label={label} className={className}>
        {children}
      </ul>
      {pages > 1 ? (
        <div className={styles.dots} aria-hidden="true" data-testid="carousel-dots">
          {Array.from({ length: pages }, (_, index) => (
            <span key={index} className={styles.dot} data-active={index === active || undefined} />
          ))}
        </div>
      ) : null}
    </>
  );
}
