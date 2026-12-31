"use client";

import { type ReactNode, startTransition, useState, useTransition } from "react";
import { Alert, Block, ToastArea, useToast } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { type AltarDesign, CANDLES, DETAILS, FLOWERS, MAX_TOYS, type Toy } from "@/domain/animals/altar";
import { footLink } from "@/features/forms/FormShell";
import { getMessages } from "@/i18n";
import { removeAltar, saveAltar } from "./actions";
import styles from "./Altar.module.css";
import { detailArt, flowerArt, toyArt } from "./drawings";

/** «Arreglar el altar» (maqueta aprobada): cada toque cambia el dibujo; nada se guarda hasta «Guardar altar». */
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
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [pending, run] = useTransition();
  const { toast, notify } = useToast();

  const change = (part: Partial<AltarDesign>) => onChange({ ...design, ...part });
  const toggle = <T,>(items: T[], item: T) => (items.includes(item) ? items.filter((other) => other !== item) : [...items, item]);

  const send = (kind: "save" | "remove") => {
    setBusy(kind);
    run(async () => {
      const problem = await (kind === "save" ? saveAltar(animalId, design) : removeAltar(animalId)).catch(() => t.failed);
      startTransition(() => {
        setError(problem);
        if (!problem) onDone(kind === "remove" ? t.removed : undefined);
      });
    });
  };

  return (
    <Block tone="tint" title={t.title} id="altar-title" className="enterCalm">
      <Choices title={t.candles}>
        {CANDLES.map((count) => (
          <Choice key={count} label={t.candleOptions[count]} chosen={design.candles === count} onChoose={() => change({ candles: count })} />
        ))}
      </Choices>
      <Choices title={t.flowers}>
        <Choice label={t.noFlowers} chosen={design.flowers === null} onChoose={() => change({ flowers: null })} />
        {FLOWERS.map((flower) => (
          <Choice key={flower} label={t.flowerOptions[flower]} chosen={design.flowers === flower} onChoose={() => change({ flowers: flower })}>
            <g transform="translate(0 -22)">{flowerArt[flower]}</g>
          </Choice>
        ))}
      </Choices>
      <Choices title={t.toys}>
        {toys.map((toy) => (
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
        ))}
      </Choices>
      <Choices title={t.details}>
        {DETAILS.map((detail) => (
          <Choice
            key={detail}
            label={t.detailOptions[detail]}
            chosen={design.details.includes(detail)}
            onChoose={() => change({ details: toggle(design.details, detail) })}
          >
            {detailArt[detail]}
          </Choice>
        ))}
      </Choices>
      {error ? <Alert tone="danger" title={error} announce="polite" /> : null}
      <div data-draft={JSON.stringify(design)} className={styles.actions}>
        <Button loading={pending && busy === "save"} loadingLabel={t.saving} disabled={pending} onClick={() => send("save")}>
          {t.save}
        </Button>
        <Button variant="ghost" data-leaves="" disabled={pending} onClick={() => onDone()}>
          {getMessages().ui.cancel}
        </Button>
      </div>
      {placed ? (
        <button type="button" className={footLink} disabled={pending} onClick={() => send("remove")}>
          {pending && busy === "remove" ? t.removing : t.remove}
        </button>
      ) : null}
      <ToastArea toast={toast} />
    </Block>
  );
}

function Choices({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section role="group" aria-label={title}>
      <h4 className={styles.groupTitle}>{title}</h4>
      <div className={styles.choices}>{children}</div>
    </section>
  );
}

function Choice({ label, chosen, onChoose, children }: { label: string; chosen: boolean; onChoose: () => void; children?: ReactNode }) {
  return (
    <button type="button" className={styles.choice} aria-pressed={chosen} onClick={onChoose}>
      {children ? (
        <svg viewBox="-42 -50 84 56" aria-hidden="true" focusable="false">
          {children}
        </svg>
      ) : null}
      {label}
    </button>
  );
}
