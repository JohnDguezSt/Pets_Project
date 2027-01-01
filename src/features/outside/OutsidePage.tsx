import Link from "next/link";
import type { ReactNode, Ref } from "react";
import { Icon } from "@/design-system/icons";
import { ScreenMotion } from "@/design-system/patterns";
import { CharacterGroup, type Stage } from "@/features/characters/CharacterGroup";
import type { CastMember } from "@/features/characters/cast";
import type { ArtKind } from "@/features/health/CareArt";
import { HomeSky } from "@/features/home/HomeSky";
import { SkyClock } from "@/features/home/SkyClock";
import { getMessages } from "@/i18n";
import styles from "./OutsidePage.module.css";

type Kind = "welcome" | "notice" | "entry";

/** Todavía no se sabe qué mascotas tiene la persona: salen de varias especies. La primera va al centro, y sola donde solo cabe una. */
const family: readonly CastMember[] = ["perro-golden-miel", "gato-corto-naranjablanco", "conejo-caidas-gris", "ave-curvo-verde"].map(
  (character) => ({ name: "", character }),
);

const stages = {
  welcome: [
    { size: "phone", width: 360, height: 176, most: 3, air: 12 },
    { size: "tablet", width: 560, height: 250, most: 3, air: 14 },
    { size: "desktop", width: 640, height: 260, most: 4, air: 14 },
  ],
  entry: [
    { size: "phone", width: 360, height: 118, most: 3, air: 6 },
    { size: "tablet", width: 560, height: 190, most: 3, air: 10 },
    { size: "desktop", width: 520, height: 186, most: 3, air: 10 },
  ],
  notice: [
    { size: "phone", width: 360, height: 190, most: 1, air: 10 },
    { size: "tablet", width: 560, height: 250, most: 1, air: 14 },
    { size: "desktop", width: 520, height: 240, most: 1, air: 14 },
  ],
} as const satisfies Record<Kind, readonly Stage[]>;

/**
 * El cielo de las pantallas sin sesión. Lo pone la plantilla de `(fuera)`: así no
 * vuelve a empezar al pasar de una a otra, y solo cambia lo que va encima.
 */
export function OutsideFrame({ children }: { children: ReactNode }) {
  return (
    <div className={styles.outside}>
      <HomeSky place="outside" />
      <SkyClock />
      {children}
    </div>
  );
}

/**
 * Pantallas sin menú, con el cielo de Inicio de orilla a orilla: el título
 * sobre el cielo y los personajes asomados a la tarjeta con el formulario o las
 * acciones. En computadora, el título va a un lado. Va dentro de `OutsideFrame`,
 * y `ScreenMotion` por fuera de todo: React solo anima la entrada y la salida
 * de lo primero que cambia.
 */
export function OutsidePage({
  kind,
  title,
  titleRef,
  text,
  back,
  after,
  art,
  children,
}: {
  kind: Kind;
  title: string;
  /** Para llevarle el foco cuando la pantalla reemplaza a un formulario. */
  titleRef?: Ref<HTMLHeadingElement>;
  text?: ReactNode;
  /** En celular, un botón para volver ocupa el lugar del logotipo. */
  back?: { href: "/" | "/entrar"; label: string };
  /** Debajo de todo, a lo ancho. */
  after?: ReactNode;
  /** Un objeto junto a un solo personaje: de qué trata la pantalla. */
  art?: ArtKind;
  /** Lo que va en la tarjeta. */
  children: ReactNode;
}) {
  return (
    <ScreenMotion turn>
      <main className={styles.page} data-kind={kind}>
        <header className={styles.head}>
          {back ? (
            <Link href={back.href} className={styles.back} aria-label={back.label}>
              <Icon name="arrowLeft" />
            </Link>
          ) : null}
          <Link href="/" className={styles.brand} data-with-back={back ? "" : undefined}>
            <span className={styles.logo} aria-hidden="true">
              <Icon name="pawPrintFill" />
            </span>
            {getMessages().app.brand}
          </Link>
          <div className={styles.words}>
            <h1 ref={titleRef} tabIndex={titleRef ? -1 : undefined} className={styles.title}>
              {title}
            </h1>
            {text ? <p className={styles.text}>{text}</p> : null}
          </div>
        </header>
        <div className={styles.desk}>
          <div className={styles.cast}>
            <CharacterGroup cast={family} stages={stages[kind]} beside={art} />
          </div>
          <div className={styles.card}>{children}</div>
        </div>
        {after}
      </main>
    </ScreenMotion>
  );
}

/** Botones de la tarjeta (`FormLink` y `FormButton`), a todo lo ancho. */
export const outsideActions = styles.actions;
/** Línea con un enlace debajo de los botones o del formulario. */
export const outsideNote = styles.note;
