"use client";

import { useRef, useState } from "react";
import { Icon, type IconName } from "@/design-system/icons";
import { MAX_SHEETS } from "@/domain/documents/documents";
import styles from "@/features/health/RegisterMenu.module.css";
import { getMessages } from "@/i18n";
import own from "./Documents.module.css";

const PHOTOS = "image/jpeg,image/png,image/webp";

/** De dónde sale una hoja: cámara, fotos o un PDF. Abre directo la cámara o los archivos del dispositivo. */
export function SourceOptions({ single = false, onFiles }: { single?: boolean; onFiles: (files: File[]) => void }) {
  const t = getMessages().documents.source;
  return (
    <>
      <ul role="list" className={`${styles.list} enterList`}>
        <Source icon="camera" label={t.camera} hint={single ? undefined : t.cameraHint} accept={PHOTOS} capture onFiles={onFiles} />
        <Source
          icon="images"
          label={t.photos}
          hint={single ? undefined : t.photosHint(MAX_SHEETS)}
          accept={PHOTOS}
          multiple={!single}
          onFiles={onFiles}
        />
        <Source icon="fileText" label={t.pdf} hint={t.pdfHint} accept="application/pdf,.pdf" onFiles={onFiles} />
      </ul>
      <p className={own.privacy}>
        <Icon name="lock" size="sm" />
        {t.private}
      </p>
    </>
  );
}

function Source({
  icon,
  label,
  hint,
  accept,
  multiple = false,
  capture = false,
  onFiles,
}: {
  icon: IconName;
  label: string;
  hint?: string;
  accept: string;
  multiple?: boolean;
  capture?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <li>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        capture={capture ? "environment" : undefined}
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])];
          // Permite elegir otra vez el mismo archivo.
          event.currentTarget.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />
      <button type="button" className={styles.option} onClick={() => input.current?.click()}>
        <span className={styles.dot} data-kind="note">
          <Icon name={icon} />
        </span>
        <span className={styles.text}>
          <span className={styles.label}>{label}</span>
          {hint ? <span className={styles.hint}>{hint}</span> : null}
        </span>
        <Icon name="chevronRight" className={styles.chevron} />
      </button>
    </li>
  );
}

/** Escritorio: un lugar para soltar las hojas o elegirlas con un clic. */
export function DropZone({
  disabled = false,
  compact = false,
  title,
  hint,
  onFiles,
}: {
  disabled?: boolean;
  /** Más baja, para ir junto a otros datos. */
  compact?: boolean;
  title?: string;
  hint?: string;
  onFiles: (files: File[]) => void;
}) {
  const t = getMessages().documents.source;
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept={`${PHOTOS},application/pdf,.pdf`}
        data-testid="document-files"
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])];
          // Permite elegir otra vez el mismo archivo.
          event.currentTarget.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />
      <button
        type="button"
        className={own.drop}
        data-compact={compact || undefined}
        data-over={over || undefined}
        disabled={disabled}
        onClick={() => input.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          const files = [...event.dataTransfer.files];
          if (files.length > 0) onFiles(files);
        }}
      >
        <span className={own.dropIcon}>
          <Icon name="imageUp" />
        </span>
        <span className={own.dropTitle}>{title ?? t.drop}</span>
        <span className={own.hint}>{hint ?? t.dropHint(MAX_SHEETS)}</span>
      </button>
    </>
  );
}
