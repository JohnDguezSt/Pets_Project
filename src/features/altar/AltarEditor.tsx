"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useState, useTransition } from "react";
import { Alert, ToastArea, useToast } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { type AltarDesign, CANDLES, DETAILS, FLOWERS, MAX_TOYS, type Toy } from "@/domain/animals/altar";
import { getMessages } from "@/i18n";
import { removeAltar, saveAltar } from "./actions";
import styles from "./Altar.module.css";
import { type AltarPet, AltarScene } from "./AltarScene";
import { Candle, detailArt, flowerArt, toyArt } from "./drawings";

/** «Arreglar el altar» (maqueta aprobada): cada toque cambia el dibujo; nada se guarda hasta «Guardar altar». */
export function AltarEditor({
  animalId,
  pet,
  initial,
  toys,
  placed,
}: {
  animalId: string;
  pet: AltarPet;
  initial: AltarDesign;
  /** Los juguetes, primero los que van más con su especie. */
  toys: readonly Toy[];
  /** Ya tiene altar: se puede quitar. */
  placed: boolean;
}) {
  const t = getMessages().altar;
  const router = useRouter();
  const [design, setDesign] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [pending, run] = useTransition();
  const { toast, notify } = useToast();

  const change = (part: Partial<AltarDesign>) => setDesign({ ...design, ...part });
  const toggle = <T,>(items: T[], item: T) => (items.includes(item) ? items.filter((other) => other !== item) : [...items, item]);

  const send = (kind: "save" | "remove") => {
    setBusy(kind);
    run(async () => {
      const problem = await (kind === "save" ? saveAltar(animalId, design) : removeAltar(animalId)).catch(() => t.failed);
      setError(problem);
      if (!problem) router.push(`/mis-mascotas/${animalId}${kind === "remove" ? "?aviso=sin-altar" : ""}`);
    });
  };

  return (
    <div className={styles.editor}>
      <AltarScene design={design} lit pet={pet} className={styles.preview} />
      <div className={styles.card}>
        <Choices title={t.candles}>
          {CANDLES.map((count) => (
            <Choice key={count} label={t.candleOptions[count]} chosen={design.candles === count} onChoose={() => change({ candles: count })}>
              {count > 0
                ? Array.from({ length: count }, (_, index) => (
                    <g key={index} transform={`translate(${(index - (count - 1) / 2) * 20} 2) scale(.6)`}>
                      <Candle height={40} lit />
                    </g>
                  ))
                : null}
            </Choice>
          ))}
        </Choices>
        <Choices title={t.flowers}>
          <Choice label={t.noFlowers} chosen={design.flowers === null} onChoose={() => change({ flowers: null })} />
          {FLOWERS.map((flower) => (
            <Choice key={flower} label={t.flowerOptions[flower]} chosen={design.flowers === flower} onChoose={() => change({ flowers: flower })}>
              <g transform="translate(0 -25) scale(1.05)">{flowerArt[flower]}</g>
            </Choice>
          ))}
        </Choices>
        <Choices title={t.toys} hint={t.toysHint}>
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
        <div className={styles.actions}>
          <Button block="mobile" loading={pending && busy === "save"} loadingLabel={t.saving} disabled={pending} onClick={() => send("save")}>
            {t.save}
          </Button>
          {placed ? (
            <Button
              variant="secondary"
              block="mobile"
              loading={pending && busy === "remove"}
              loadingLabel={t.removing}
              disabled={pending}
              onClick={() => send("remove")}
            >
              {t.remove}
            </Button>
          ) : null}
        </div>
      </div>
      <ToastArea toast={toast} />
    </div>
  );
}

function Choices({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section role="group" aria-label={hint ? `${title}. ${hint}` : title}>
      <h2 className={styles.groupTitle}>{title}</h2>
      {hint ? <p className={styles.groupHint}>{hint}</p> : null}
      <div className={styles.choices}>{children}</div>
    </section>
  );
}

function Choice({ label, chosen, onChoose, children }: { label: string; chosen: boolean; onChoose: () => void; children?: ReactNode }) {
  return (
    <button type="button" className={styles.choice} aria-pressed={chosen} onClick={onChoose}>
      {children ? (
        <svg viewBox="-46 -56 92 62" aria-hidden="true" focusable="false">
          {children}
        </svg>
      ) : null}
      {label}
    </button>
  );
}
