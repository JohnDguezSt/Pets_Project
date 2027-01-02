"use client";

import { type ReactNode, startTransition, useState, useTransition } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { Alert, ToastArea, useToast } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { type AltarDesign, CANDLES, DETAILS, FLOWERS, MAX_TOYS, type Toy } from "@/domain/animals/altar";
import { Sheet, SheetFoot } from "@/features/documents/Sheet";
import { Points } from "@/features/farewell/Points";
import { getMessages } from "@/i18n";
import { removeAltar, saveAltar } from "./actions";
import styles from "./Altar.module.css";
import { Bouquet, Candle, detailArt, toyArt } from "./drawings";

const PARTS = ["candles", "flowers", "toys", "details"] as const;
type Part = (typeof PARTS)[number];
const ICONS: Record<Part, IconName> = { candles: "flame", flowers: "flower", toys: "pawPrint", details: "sparkles" };

/**
 * «Arreglar altar» (maqueta aprobada el 1 ene 2027): cada adorno con su dibujo;
 * cada toque cambia el altar y nada se guarda hasta «Guardar altar». Los
 * grupos van en pestañas, para que el altar se vea completo mientras se arregla.
 */
export function AltarEditor({
  animalId,
  design,
  onChange,
  toys,
  placed,
  onDone,
}: {
  animalId: string;
  design: AltarDesign;
  onChange: (design: AltarDesign) => void;
  /** Los juguetes, primero los que van más con su especie. */
  toys: readonly Toy[];
  /** Ya tiene altar: se puede quitar. */
  placed: boolean;
  /** Se guardó, se quitó (con su aviso) o se canceló. */
  onDone: (message?: string) => void;
}) {
  const t = getMessages().altar;
  const [part, setPart] = useState<Part>("candles");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [pending, run] = useTransition();
  const { toast, notify } = useToast();

  const change = (changed: Partial<AltarDesign>) => onChange({ ...design, ...changed });
  const toggle = <T,>(items: T[], item: T) => (items.includes(item) ? items.filter((other) => other !== item) : [...items, item]);

  const send = (kind: "save" | "remove") => {
    setBusy(kind);
    run(async () => {
      const problem = await (kind === "save" ? saveAltar(animalId, design) : removeAltar(animalId)).catch(() => t.failed);
      startTransition(() => {
        setError(problem);
        setAsking(false);
        if (!problem) onDone(kind === "remove" ? t.removed : undefined);
      });
    });
  };

  const choices: Record<Part, ReactNode> = {
    candles: CANDLES.map((count) => (
      <Choice key={count} label={t.candleOptions[count]} chosen={design.candles === count} onChoose={() => change({ candles: count })}>
        {count > 0
          ? Array.from({ length: count }, (_, index) => (
              <g key={index} transform={`translate(${(index - (count - 1) / 2) * (count > 2 ? 19 : 28)} 4) scale(${count > 2 ? 0.62 : 0.72})`}>
                <Candle height={index % 2 && count > 2 ? 44 : 54} lit />
              </g>
            ))
          : null}
      </Choice>
    )),
    flowers: (
      <>
        <Choice label={t.noFlowers} chosen={design.flowers === null} onChoose={() => change({ flowers: null })} />
        {FLOWERS.map((flower) => (
          <Choice key={flower} label={t.flowerOptions[flower]} chosen={design.flowers === flower} onChoose={() => change({ flowers: flower })}>
            <g transform="translate(0 2) scale(.56)">
              <Bouquet flower={flower} />
            </g>
          </Choice>
        ))}
      </>
    ),
    toys: toys.map((toy) => (
      <Choice
        key={toy}
        label={t.toyOptions[toy]}
        chosen={design.toys.includes(toy)}
        onChoose={() => {
          if (!design.toys.includes(toy) && design.toys.length === MAX_TOYS) notify(t.toysFull);
          else change({ toys: toggle(design.toys, toy) });
        }}
      >
        {toyArt[toy]}
      </Choice>
    )),
    details: DETAILS.map((detail) => (
      <Choice
        key={detail}
        label={t.detailOptions[detail]}
        chosen={design.details.includes(detail)}
        onChoose={() => change({ details: toggle(design.details, detail) })}
      >
        {detailArt[detail]}
      </Choice>
    )),
  };

  return (
    <div data-draft={JSON.stringify(design)} className={`${styles.editor} enterCalm`}>
      <div role="group" aria-label={t.parts} className={styles.parts}>
        {PARTS.map((key) => (
          <button key={key} type="button" className={styles.part} aria-pressed={part === key} onClick={() => setPart(key)}>
            <Icon name={ICONS[key]} />
            {t[key]}
          </button>
        ))}
      </div>
      {PARTS.map((key) => (
        <section key={key} role="group" aria-label={t[key]} className={styles.group} data-off={part === key ? undefined : ""}>
          <h2 className={styles.groupTitle} data-plain={key === "toys" ? undefined : ""}>
            <span>{t[key]}</span>
            {key === "toys" ? <small>{t.toysMost}</small> : null}
          </h2>
          <div className={styles.choices}>{choices[key]}</div>
        </section>
      ))}
      {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
      <div className={styles.save} data-dock="">
        <Button variant="neutral" data-leaves="" disabled={pending} onClick={() => onDone()}>
          {getMessages().ui.cancel}
        </Button>
        <Button loading={pending && busy === "save"} loadingLabel={t.saving} disabled={pending} onClick={() => send("save")}>
          {t.save}
        </Button>
      </div>
      {placed ? (
        <button type="button" className={styles.remove} aria-haspopup="dialog" disabled={pending} onClick={() => setAsking(true)}>
          {t.remove}
        </button>
      ) : null}
      <Sheet open={asking} icon="flower" title={t.removeTitle} locked={pending} onClose={() => setAsking(false)}>
        <Points items={t.removePoints} icons={["images", "flame"]} />
        <SheetFoot>
          <Button variant="ghost" disabled={pending} onClick={() => setAsking(false)}>
            {t.keep}
          </Button>
          <Button variant="danger" loading={pending && busy === "remove"} loadingLabel={t.removing} onClick={() => send("remove")}>
            {t.removeConfirm}
          </Button>
        </SheetFoot>
      </Sheet>
      <ToastArea toast={toast} />
    </div>
  );
}

function Choice({ label, chosen, onChoose, children }: { label: string; chosen: boolean; onChoose: () => void; children?: ReactNode }) {
  return (
    <button type="button" className={styles.choice} aria-pressed={chosen} onClick={onChoose}>
      {chosen ? (
        <span className={`${styles.chosen} enter`}>
          <Icon name="check" />
        </span>
      ) : null}
      {children ? (
        <svg viewBox="-42 -54 84 60" className={styles.art} aria-hidden="true" focusable="false">
          {children}
        </svg>
      ) : (
        <span className={styles.art}>
          <Icon name="ban" />
        </span>
      )}
      {label}
    </button>
  );
}
