"use client";

import { type ReactNode, startTransition, useEffect, useRef, useState } from "react";
import { Icon } from "@/design-system/icons";
import { ToastArea, useToast } from "@/design-system/patterns";
import { Button, ButtonLink } from "@/design-system/primitives";
import type { AltarDesign, Toy } from "@/domain/animals/altar";
import { CharacterImage } from "@/features/characters/CharacterGroup";
import { Landscape } from "@/features/shell/Landscape";
import { getMessages } from "@/i18n";
import styles from "./Altar.module.css";
import { AltarEditor } from "./AltarEditor";
import { type AltarPet, AltarScene } from "./AltarScene";
import { LightCandles } from "./LightCandles";

/**
 * «Un recuerdo» (maqueta aprobada el 1 ene 2027): el altar bajo la noche, con su
 * nombre y sus palabras. «Arreglar altar» cambia lo demás por los adornos, y el
 * dibujo se actualiza con cada toque. El altar es opcional: sin él, en su lugar
 * va su foto.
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
  unknownLook,
  photo,
  intro,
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
  /** Falta un dato para saber su ilustración. */
  unknownLook: boolean;
  /** Su foto en grande, si no tiene altar. */
  photo: ReactNode;
  /** Su nombre, sus años y sus palabras. */
  intro: ReactNode;
  children: ReactNode;
}) {
  const t = getMessages().altar;
  const memory = getMessages().farewell.memory;
  const { toast, notify } = useToast();
  const [draft, setDraft] = useState<AltarDesign | null>(startEditing ? (altar ?? first) : null);
  const design = draft ?? altar;
  const editing = draft !== null;
  // Lo que se cambia está arriba, aunque se haya deslizado la página.
  const was = useRef(editing);
  useEffect(() => {
    if (was.current === editing) return;
    was.current = editing;
    window.scrollTo({ top: 0 });
  }, [editing]);
  const edit = () => startTransition(() => setDraft(altar ?? first));
  const done = (message?: string) => {
    setDraft(null);
    if (message) notify(message);
  };

  return (
    <>
      <Landscape
        kind="pet"
        sky="night"
        calm
        editing={editing}
        back={editing ? { onClick: () => done(), label: memory.backToMemory } : { href: "/mis-mascotas/anteriores", label: memory.back }}
        title={editing ? t.edit : undefined}
        scene={
          <div className={styles.stage} data-photo={design ? undefined : ""} data-editing={editing || undefined}>
            {design ? <AltarScene design={design} lit={lit || editing} pet={pet} /> : (
              <>
                {pet.character ? <CharacterImage character={pet.character} className={`${styles.companion} enterCalm`} /> : null}
                <div className={styles.portrait}>{photo}</div>
              </>
            )}
          </div>
        }
        beside={
          draft ? (
            <AltarEditor animalId={animalId} design={draft} onChange={setDraft} toys={toys} placed={altar !== null} onDone={done} />
          ) : (
            <div className={`${styles.about} enterCalm`}>
              {intro}
              {canKeep ? (
                <div className={styles.actions}>
                  {altar && altar.candles > 0 ? (
                    <LightCandles animalId={animalId} candles={altar.candles} lit={lit} />
                  ) : (
                    <Button onClick={edit}>
                      <Icon name="flame" />
                      {altar ? t.addCandle : t.add}
                    </Button>
                  )}
                  {altar ? (
                    <Button variant="neutral" onClick={edit}>
                      <Icon name="flower" />
                      {t.edit}
                    </Button>
                  ) : null}
                  <ButtonLink variant="neutral" href={`/mis-mascotas/${animalId}/editar`}>
                    <Icon name="pencil" />
                    {memory.edit}
                  </ButtonLink>
                  {unknownLook ? (
                    <ButtonLink variant="neutral" href={`/mis-mascotas/${animalId}/editar#ilustracion`}>
                      <Icon name="sparkles" />
                      {memory.chooseLook}
                    </ButtonLink>
                  ) : null}
                </div>
              ) : null}
            </div>
          )
        }
      >
        <div className={styles.rest} hidden={editing}>
          {children}
        </div>
      </Landscape>
      <ToastArea toast={toast} />
    </>
  );
}
