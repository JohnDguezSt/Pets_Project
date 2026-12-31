"use client";

import { useState, useTransition } from "react";
import { Alert } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { ArtDot, EntryRow } from "@/features/health/EntryRow";
import { formatDateShort, formatTime, joinList } from "@/features/treatments/format";
import { PetSheet } from "@/features/windows/PetSheet";
import { getMessages } from "@/i18n";
import type { FeedingPlan } from "@/server/feeding";
import { removePlate } from "./actions";
import styles from "./Plate.module.css";

const t = getMessages().feeding;

const period = ({ startedOn, endedOn }: FeedingPlan) =>
  startedOn && endedOn
    ? t.history.period(formatDateShort(startedOn), formatDateShort(endedOn))
    : endedOn
      ? t.history.until(formatDateShort(endedOn))
      : startedOn
        ? t.history.since(formatDateShort(startedOn))
        : null;

/** Un alimento en el Historial; al tocarlo se ve completo. */
export function FoodRow({ petId, plan, canEdit }: { petId: string; plan: FeedingPlan; canEdit: boolean }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [removing, startRemoving] = useTransition();
  const when = period(plan);
  const facts = [
    [t.portion, plan.portion],
    [t.history.times, joinList(plan.times.map(formatTime))],
    [t.avoid, joinList(plan.avoid)],
    [t.history.reason, plan.reason],
  ].filter(([, value]) => value);
  return (
    <>
      <EntryRow onClick={() => setOpen(true)} lead={<ArtDot icon="bowlFood" />} kicker={plan.endedOn ? t.history.kind : t.history.kindNow} title={plan.food}>
        {when ? <span className={styles.hint}>{when}</span> : null}
      </EntryRow>
      <PetSheet open={open} petId={petId} art="food" title={plan.food} kicker={plan.endedOn ? t.history.kind : t.history.kindNow} locked={removing} onClose={() => setOpen(false)}>
        <div className={styles.form}>
          {when || plan.byVet ? <p>{[when, plan.byVet ? t.byVet : null].filter(Boolean).join(". ")}</p> : null}
          {facts.length > 0 ? (
            <dl className={styles.past}>
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {failed ? <Alert tone="danger" announce="polite" title={t.errors.failed} /> : null}
          {canEdit ? (
            <Button
              variant="neutral"
              block
              loading={removing}
              onClick={() =>
                startRemoving(async () => {
                  const problem = await removePlate(plan.id).catch(() => t.errors.failed);
                  if (problem) setFailed(true);
                  else setOpen(false);
                })
              }
            >
              {t.history.remove}
            </Button>
          ) : null}
        </div>
      </PetSheet>
    </>
  );
}
