"use client";

import Link from "next/link";
import { type ReactNode, startTransition, useState } from "react";
import { Icon } from "@/design-system/icons";
import { Block, Carved, ToastArea, useToast } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import type { AltarDesign, Toy } from "@/domain/animals/altar";
import { getMessages } from "@/i18n";
import styles from "./Altar.module.css";
import { AltarEditor } from "./AltarEditor";
import { type AltarPet, AltarScene } from "./AltarScene";
import { LightCandles } from "./LightCandles";

/**
 * «Un recuerdo» (maqueta aprobada el 25 dic 2026): el altar en grande con su
 * nombre y sus palabras al lado. «Arreglar altar» cambia la columna de al lado
 * por los adornos, y el dibujo se actualiza con cada toque. El altar es
 * opcional: sin él, en su lugar va su foto.
 */
export function AltarBoard({
  animalId,
  pet,
  altar,
  lit,
  first,
  toys,
  canKeep,
  startEditing,
  photo,
  intro,
  aside,
  children,
}: {
  animalId: string;
  pet: AltarPet;
  altar: AltarDesign | null;
  lit: boolean;
  /** Con qué empieza un altar nuevo. */
  first: AltarDesign;
  toys: readonly Toy[];
  canKeep: boolean;
  startEditing: boolean;
  /** Su foto en grande, si no tiene altar. */
  photo: ReactNode;
  /** Su nombre, sus años y sus palabras. */
  intro: ReactNode;
  /** «Sus datos». */
  aside: ReactNode;
  children: ReactNode;
}) {
  const t = getMessages().altar;
  const { toast, notify } = useToast();
  const [draft, setDraft] = useState<AltarDesign | null>(startEditing ? (altar ?? first) : null);
  const design = draft ?? altar;
  const edit = () => startTransition(() => setDraft(altar ?? first));

  return (
    <div className={`${styles.board} enterCalm`} data-editing={draft ? "" : undefined}>
      <div className={styles.block}>
        <Carved mask className={styles.stage}>
          <div data-photo="" className={styles.wallpaper}>
            {design ? <AltarScene design={design} lit={lit || draft !== null} pet={pet} /> : photo}
          </div>
          <Link href="/mis-mascotas/anteriores" data-cut="pill" className={styles.back} aria-label={getMessages().farewell.memory.back}>
            <Icon name="arrowLeft" />
          </Link>
        </Carved>
      </div>
      <aside className={styles.side}>
        {draft ? (
          <AltarEditor
            animalId={animalId}
            design={draft}
            onChange={setDraft}
            toys={toys}
            placed={altar !== null}
            onDone={(message) => {
              setDraft(null);
              if (message) notify(message);
            }}
          />
        ) : (
          <>
            <Block tone="ink">
              {intro}
              {canKeep && altar ? (
                <>
                  {altar.candles > 0 ? (
                    <LightCandles animalId={animalId} candles={altar.candles} lit={lit} />
                  ) : (
                    <Button className={styles.white} onClick={edit}>
                      <Icon name="flame" />
                      {t.addCandle}
                    </Button>
                  )}
                  <Button className={styles.outline} onClick={edit}>
                    <Icon name="flower" />
                    {t.edit}
                  </Button>
                </>
              ) : canKeep ? (
                <Button className={styles.white} onClick={edit}>
                  <Icon name="flame" />
                  {t.add}
                </Button>
              ) : null}
            </Block>
            {aside}
          </>
        )}
      </aside>
      <div className={styles.rest}>{children}</div>
      <ToastArea toast={toast} />
    </div>
  );
}
