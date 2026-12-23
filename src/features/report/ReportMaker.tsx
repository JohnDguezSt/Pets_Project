"use client";

import Link from "next/link";
import { startTransition, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/design-system/icons";
import { Alert, FormField, NoticeMotion, Skeleton, SkeletonMotion } from "@/design-system/patterns";
import { Button, Checkbox, Input } from "@/design-system/primitives";
import { canSend, download, slug } from "@/features/documents/document-files";
import { getMessages } from "@/i18n";
import type { ReportData } from "./data";
import type { ReportOptions } from "./layout";
import { buildReport, type Report } from "./pdf";
import styles from "./Report.module.css";
import { ReportPage } from "./ReportPage";

const noStore = () => () => {};
const NAME_MAX = 80;
/** Espera a que se deje de escribir el nombre antes de rehacer el PDF. */
const TYPING_MS = 350;

type Built = Report & { url: string };

/** Hacer la ficha para el veterinario (maqueta del hito 4): qué incluye, cómo queda, enviar y descargar. */
export function ReportMaker({ data, myName, editHref }: { data: ReportData; myName: string | null; editHref: `/mis-mascotas/${string}/editar` }) {
  const t = getMessages().report;
  const [included, setIncluded] = useState({ vaccines: true, treatments: true, weight: true, notes: false, owner: myName !== null });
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
  const wanted = JSON.stringify([data, { ...included, owner: name } satisfies ReportOptions, attempt]);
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
    id: `ficha-${key}`,
    checked: included[key],
    onChange: () => {
      setIncluded((value) => ({ ...value, [key]: !value[key] }));
      if (key === "owner" && !myName) startTransition(() => setAsksName(!included.owner));
    },
  });

  return (
    <div className={styles.maker}>
      <div className={styles.preview}>
        {built ? (
          <a href={built.url} target="_blank" rel="noreferrer" className={`${styles.sheet} enter`} aria-busy={!ready || undefined}>
            <span className={styles.paper}>
              <ReportPage ops={built.pages[0]!} data={data} label={t.preview(data.name)} className={styles.page} />
            </span>
            <span className={styles.open}>
              {t.open(built.pages.length)}
              <Icon name="arrowUpRight" size="sm" />
            </span>
          </a>
        ) : failed ? null : (
          <SkeletonMotion>
            <Skeleton className={styles.waiting} />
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
      </div>

      <div className={styles.options}>
        <h2 className={styles.title}>{t.includes}</h2>
        <div role="group" aria-label={t.includes} className={styles.toggles}>
          <Checkbox {...toggle("vaccines")} label={t.options.vaccines} />
          <Checkbox {...toggle("treatments")} label={t.options.treatments} />
          <Checkbox {...toggle("weight")} label={t.options.weight} />
          <Checkbox {...toggle("notes")} label={t.options.notes} hint={t.options.notesHint} />
          <Checkbox {...toggle("owner")} label={t.options.owner} hint={t.options.ownerHint} />
        </div>
        {asksName ? (
          <NoticeMotion>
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
          </NoticeMotion>
        ) : null}
        {data.alerts ? null : (
          <p className={styles.note}>
            <Icon name="warning" />
            <span>
              {t.noAlerts} <Link href={editHref}>{t.addAlerts}</Link>
            </span>
          </p>
        )}
        <p className={styles.note}>
          <Icon name="info" />
          <span>{t.notice}</span>
        </p>
        {message ? (
          <p role="alert" className={styles.message}>
            {message}
          </p>
        ) : null}
        {sendable ? (
          <Button block disabled={!ready} onClick={() => void send()}>
            <Icon name="share" />
            {t.send}
          </Button>
        ) : null}
        <Button
          block
          variant={sendable ? "secondary" : "primary"}
          disabled={!ready}
          onClick={() => {
            if (built) download([built.file]);
          }}
        >
          <Icon name="download" />
          {t.download}
        </Button>
      </div>
    </div>
  );
}
