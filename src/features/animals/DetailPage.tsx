import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/design-system/icons";
import { appear, Loading, Skeleton } from "@/design-system/patterns";
import { StickyColumn } from "@/features/shell/StickyColumn";
import { getMessages } from "@/i18n";
import styles from "./DetailPage.module.css";
import { PetPhoto } from "./PetPhoto";

/**
 * Detalle de algo de una mascota (tratamiento, peso): lo principal en un panel
 * de color, fijo a la izquierda en computadora, y lo demás en bloques.
 */
export function DetailPage({
  back,
  pet,
  panel,
  message,
  children,
}: {
  back: { href: string; label: string };
  pet: { id: string; name: string; photoUrl: string | null };
  panel: ReactNode;
  /** Avisos, sobre los bloques. */
  message?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`${styles.page} ${appear}`}>
      <StickyColumn className={styles.side}>
        <div className={styles.panel}>
          <div className={styles.top}>
            <Link href={back.href} className={styles.round} aria-label={back.label}>
              <Icon name="arrowLeft" />
            </Link>
            <span className={styles.pet}>
              <PetPhoto id={pet.id} name={pet.name} url={pet.photoUrl} className={styles.face} />
              {pet.name}
            </span>
          </div>
          {panel}
        </div>
      </StickyColumn>
      <div className={styles.main}>
        {message}
        {children}
      </div>
    </div>
  );
}

/** El dato principal, enorme, con su explicación al lado. */
export function BigNumber({ value, children }: { value: string; children: ReactNode }) {
  return (
    <p className={styles.big}>
      <b>{value}</b>
      <span>{children}</span>
    </p>
  );
}

export const detailKicker = styles.kicker;
export const detailTitle = styles.title;
export const detailText = styles.text;
/** Aclaración con su icono, al pie del panel. */
export const detailNote = styles.note;
/** Bloques que se acomodan de dos en dos. */
export const detailPair = styles.pair;
/** Título y aclaración en un renglón. */
export const detailHead = styles.head;

export function DetailLoading() {
  return (
    <Loading label={getMessages().ui.loadingProfile} className={styles.page}>
      <Skeleton className={styles.panelSkeleton} />
      <div className={styles.main}>
        <Skeleton className={styles.blockSkeleton} />
        <div className={styles.pair}>
          <Skeleton className={styles.blockSkeleton} />
          <Skeleton className={styles.blockSkeleton} />
        </div>
      </div>
    </Loading>
  );
}
