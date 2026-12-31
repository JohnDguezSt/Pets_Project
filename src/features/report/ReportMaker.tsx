"use client";

import Link from "next/link";
import { startTransition, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, Block, Chips, FormField, NoticeMotion, Skeleton, SkeletonMotion } from "@/design-system/patterns";
import { Button, Input, Switch } from "@/design-system/primitives";
import { DetailPage, detailHead, detailKicker, detailNote } from "@/features/animals/DetailPage";
import { canSend, download, slug } from "@/features/documents/document-files";
import { conditionsHref } from "@/features/conditions/ConditionsRow";
import { FormButton } from "@/features/forms/FormShell";
import { getMessages } from "@/i18n";
import type { DiaryPeriod, ReportData } from "./data";
import type { ReportOptions } from "./layout";
import { buildReport, type Report } from "./pdf";
import styles from "./Report.module.css";
import { ReportPage } from "./ReportPage";

const noStore = () => () => {};
const NAME_MAX = 80;
/** Espera a que se deje de escribir el nombre antes de rehacer el PDF. */
const TYPING_MS = 350;
const DIARY_PERIODS: readonly DiaryPeriod[] = [7, 30, 90];

type Built = Report & { url: string };

/** Hacer la ficha para el veterinario (maqueta aprobada el 26 dic 2026): qué incluye, cómo queda, enviar y descargar. */
export function ReportMaker({
  data,
  myName,
  pet,
}: {
  data: ReportData;
  myName: string | null;
  pet: { id: string; name: string; photoUrl: string | null };
}) {
  const t = getMessages().report;
  const [included, setIncluded] = useState({ vaccines: true, parasites: data.parasites.length > 0, treatments: true, weight: true, notes: data.notesChosen, diary: false, visit: true, vet: true, owner: myName !== null });
  const [period, setPeriod] = useState<DiaryPeriod>(7);
  /** Aparte del interruptor, para animarlo. */
  const [asksPeriod, setAsksPeriod] = useState(false);
  /** Quien no tiene nombre en su cuenta lo escribe aquí; aparte de la casilla para animarlo. */
  const [asksName, setAsksName] = useState(false);
  const [owner, setOwner] = useState(myName ?? "");
  const [built, setBuilt] = useState<Built | null>(null);
  /** Lo que muestra `built`; si cambió algo, el PDF se está rehaciendo. */
  const [builtFrom, setBuiltFrom] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const sendable = useSyncExternalStore(noStore, canSend, () => false);

  const name = included.owner ? owner.replace(/\s+/g, " ").trim() : "";
  const wanted = JSON.stringify([data, { ...included, diary: included.diary ? period : 0, owner: name } satisfies ReportOptions, attempt]);
  const ready = built !== null && builtFrom === wanted;
  const started = useRef(false);

  useEffect(() => {
    let current = true;
    const make = async () => {
      const [from, options] = JSON.parse(wanted) as [ReportData, ReportOptions];
      const report = await buildReport(from, options, `ficha-${slug(from.name)}-${from.today}.pdf`);
      if (!current) return;
      startTransition(() => {
        setBuilt({ ...report, url: URL.createObjectURL(report.file) });
        setBuiltFrom(wanted);
        setFailed(false);
      });
    };
    const timer = setTimeout(
      () => void make().catch(() => {
        if (current) startTransition(() => setFailed(true));
      }),
      started.current ? TYPING_MS : 0,
    );
    started.current = true;
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [wanted]);
  const url = built?.url;
  useEffect(() => {
    // La dirección anterior se suelta un poco después, por si se acaba de abrir.
    if (url) return () => void setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }, [url]);

  const send = async () => {
    if (!built) return;
    setMessage(null);
    try {
      await navigator.share({ files: [built.file], title: t.pdf.fileTitle(data.name) });
    } catch (error) {
      // Cerró el menú de enviar: no es un error.
      if (!(error instanceof DOMException && error.name === "AbortError")) setMessage(t.sendFailed);
    }
  };
  const toggle = (key: keyof typeof included) => ({
    label: t.options[key],
    checked: included[key],
    onCheckedChange: (checked: boolean) => {
      setIncluded((value) => ({ ...value, [key]: checked }));
      if (key === "owner" && !myName) startTransition(() => setAsksName(checked));
      if (key === "diary") startTransition(() => setAsksPeriod(checked));
    },
  });

  return (
    <DetailPage
      back={{ href: `/mis-mascotas/${pet.id}?vista=documentos`, label: getMessages().documents.form.back }}
      pet={pet}
      panel={
        <>
          <h1 className={styles.title}>{t.title}</h1>
          <div role="group" aria-labelledby="ficha-incluye">
            <p id="ficha-incluye" className={detailKicker}>
              {t.includes}
            </p>
            <div className={styles.toggles}>
              <Switch {...toggle("vaccines")} />
              {data.parasites.length > 0 ? <Switch {...toggle("parasites")} /> : null}
              <Switch {...toggle("treatments")} />
              <Switch {...toggle("weight")} />
              {data.diary.length > 0 ? <Switch {...toggle("diary")} hint={t.options.notesHint} /> : null}
              {asksPeriod ? (
                <NoticeMotion>
                  <Chips
                    label={t.options.diaryDays}
                    options={DIARY_PERIODS.map((days) => ({ value: String(days), label: t.diaryPeriods[days] }))}
                    value={String(period)}
                    onChange={(value) => setPeriod(Number(value) as DiaryPeriod)}
                  />
                </NoticeMotion>
              ) : null}
              {data.notes.length > 0 ? (
                <Switch {...toggle("notes")} hint={data.notesChosen ? t.options.notesChosen : t.options.notesHint} />
              ) : null}
              {data.visit ? <Switch {...toggle("visit")} /> : null}
              {data.vet ? <Switch {...toggle("vet")} /> : null}
              <Switch {...toggle("owner")} hint={t.options.ownerHint} />
            </div>
          </div>
          {asksName ? (
            <NoticeMotion>
              <div className={styles.name}>
                <FormField id="ficha-nombre" label={t.yourName} hint={t.yourNameHint}>
                  {(control) => (
                    <Input
                      {...control}
                      autoComplete="name"
                      maxLength={NAME_MAX}
                      value={owner}
                      onChange={(event) => setOwner(event.currentTarget.value)}
                    />
                  )}
                </FormField>
              </div>
            </NoticeMotion>
          ) : null}
          {sendable ? (
            <FormButton look="solid" disabled={!ready} onClick={() => void send()}>
              <Icon name="share" />
              {t.send}
            </FormButton>
          ) : null}
          <FormButton
            look={sendable ? "outline" : "solid"}
            disabled={!ready}
            onClick={() => {
              if (built) download([built.file]);
            }}
          >
            <Icon name="filePdf" />
            {t.download}
          </FormButton>
          {message ? (
            <p role="alert" className={detailKicker}>
              {message}
            </p>
          ) : null}
          {data.conditionsMissing ? (
            <p className={detailNote}>
              <Icon name="firstAid" />
              <span>
                {t.noConditions} <Link href={conditionsHref(pet.id)}>{t.addConditions}</Link>
              </span>
            </p>
          ) : null}
          <p className={detailNote}>
            <Icon name="warning" />
            <span>{t.notice}</span>
          </p>
        </>
      }
    >
      <Block tone="tint">
        <div className={detailHead}>
          <h2>{t.previewTitle}</h2>
          {built ? (
            <a href={built.url} target="_blank" rel="noreferrer" className={styles.open}>
              {t.open(built.pages.length)}
            </a>
          ) : null}
          <p className={styles.live}>{t.previewHint}</p>
        </div>
        {built ? (
          // La misma acción que «Ver completa», para quien toca la hoja.
          <a href={built.url} target="_blank" rel="noreferrer" tabIndex={-1} className={`${styles.paper} enter`} aria-busy={!ready || undefined}>
            <ReportPage ops={built.pages[0]!} data={data} label={t.preview(data.name)} className={styles.page} />
          </a>
        ) : failed ? null : (
          <SkeletonMotion>
            <Skeleton onCard className={styles.paper} />
          </SkeletonMotion>
        )}
        {failed ? (
          <NoticeMotion>
            <Alert tone="danger" title={t.failed} announce="polite">
              <Button variant="secondary" size="sm" onClick={() => setAttempt((value) => value + 1)}>
                {t.retry}
              </Button>
            </Alert>
          </NoticeMotion>
        ) : null}
      </Block>
    </DetailPage>
  );
}
