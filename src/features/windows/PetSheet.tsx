"use client";

import type { ComponentProps, ReactNode } from "react";
import { type DiaryPet, DiaryScene } from "@/features/diary/DiaryScene";
import { Sheet, WindowPage } from "@/features/documents/Sheet";
import type { CareArtKind } from "@/features/health/CareArt";
import { useWindowPet } from "./pets";
import styles from "./PetSheet.module.css";

type Look = {
  /** De quién es; sin esto, la primera de la cuenta. */
  petId?: string;
  /** Ya se tiene a la mano: no hay que buscarla. */
  pet?: DiaryPet;
  /** Todavía no se sabe para cuál es: salen las dos primeras. */
  together?: boolean;
  /** Lo que se registra, junto a su mascota. */
  art?: CareArtKind;
};

/** El paisaje de Inicio con su personaje y, a su lado, el objeto de lo que se registra. Los dos se apoyan detrás de la orilla. */
function WindowScene({ petId, pet: given, art, together = false, shape }: Look & { shape: "side" | "top" }) {
  const found = useWindowPet(petId);
  const second = useWindowPet(undefined, 1);
  const friend = together ? second : null;
  return (
    <DiaryScene pet={given ?? found} friend={friend} shape={shape} className={styles.scene} beside={art !== undefined && !friend}>
      {art && !friend ? (
        // Ya viene en WebP y a su medida.
        // eslint-disable-next-line @next/next/no-img-element
        <img key={art} src={`/iconos-3d/${art}.webp`} alt="" width={320} height={320} className={styles.art} />
      ) : null}
    </DiaryScene>
  );
}

/** Ventana con el paisaje de su mascota (maqueta aprobada el 31 dic 2026): la ancha lo lleva a un lado; la chica, arriba. */
export function PetSheet({ petId, pet, art, together, ...sheet }: Look & Omit<ComponentProps<typeof Sheet>, "scene" | "icon">) {
  return <Sheet {...sheet} scene={<WindowScene petId={petId} pet={pet} art={art} together={together} shape={sheet.wide ? "side" : "top"} />} />;
}

/** Lo mismo, como página: a donde llegan los enlaces directos. */
export function PetPage({ petId, art, ...page }: { petId: string; art?: CareArtKind; kicker?: string; title: ReactNode; back: { href: string; label: string }; children: ReactNode }) {
  return <WindowPage {...page} scene={<WindowScene petId={petId} art={art} shape="side" />} />;
}
