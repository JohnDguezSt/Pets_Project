"use client";

import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { Icon } from "@/design-system/icons";
import { blobClip } from "@/design-system/patterns";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { chooseMainPhoto } from "@/features/animals/photo-actions";
import { getMessages } from "@/i18n";
import { AddMany, type Batch } from "./AddMany";
import { AddPhoto } from "./AddPhoto";
import { GalleryContext, type GalleryValue, type PhotoView, useGallery } from "./gallery-context";
import { PhotoPicker, type PickTarget } from "./PhotoPicker";
import { PhotoViewer } from "./PhotoViewer";
import type { EventPhotos } from "./views";
import styles from "./Gallery.module.css";

/** Más fotos que esto no caben como puntos: se escribe «9 / 14». */
const MAX_DOTS = 8;

/**
 * Comparte la foto que se está viendo entre el carrusel, su pie, las miniaturas
 * de la pestaña Fotos y el botón de foto. Deslizar solo cambia la que se ve;
 * «Usar como principal» elige la que sale en Inicio y Mis mascotas.
 */
export function GalleryProvider({
  animalId,
  name,
  canEdit,
  photos: incoming,
  mainId: savedMainId,
  initialId,
  today,
  children,
}: {
  animalId: string;
  name: string;
  canEdit: boolean;
  /** La principal primero y luego de la más reciente a la más antigua. */
  photos: PhotoView[];
  mainId: string | null;
  /** Foto con la que se abre (?foto=). */
  initialId?: string;
  /** Hoy en la zona de la persona (AAAA-MM-DD). */
  today: string;
  children: ReactNode;
}) {
  const track = useRef<HTMLDivElement | null>(null);
  // El orden no cambia mientras se está en el perfil: elegir otra principal no mueve las fotos de lugar.
  const [order, setOrder] = useState(() => incoming.map((photo) => photo.id));
  const [shown, setShown] = useState(() => Math.max(0, incoming.findIndex((photo) => photo.id === initialId)));
  const [chosen, setChosen] = useState<{ id: string; over: string | null } | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [picking, setPicking] = useState<PickTarget | null>(null);
  const [batch, setBatch] = useState<Batch | null>(null);
  const [added, setAdded] = useState<ReadonlySet<string>>(() => new Set());
  const [failed, setFailed] = useState(false);
  const [choosing, startChoosing] = useTransition();

  // Si llegan fotos distintas (se agregó o borró una), se toma el orden nuevo y se empieza por la principal.
  if (order.length !== incoming.length || incoming.some((photo) => !order.includes(photo.id))) {
    setOrder(incoming.map((photo) => photo.id));
    setShown(Math.max(0, incoming.findIndex((photo) => photo.id === initialId)));
  }

  const photos = useMemo(
    () => order.flatMap((id) => incoming.find((photo) => photo.id === id) ?? []),
    [order, incoming],
  );
  // La elección se ve al instante; en cuanto llega el dato guardado, manda él.
  const mainId = chosen && chosen.over === savedMainId ? chosen.id : savedMainId;

  const scrollTo = (index: number, smooth: boolean) => {
    const element = track.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element?.scrollTo({ left: index * element.clientWidth, behavior: smooth && !calm ? "smooth" : "instant" });
  };

  // Al llegar (o si cambian las fotos), el carrusel empieza en la foto pedida.
  const start = useRef(shown);
  useLayoutEffect(() => {
    start.current = shown;
  });
  useLayoutEffect(() => {
    scrollTo(start.current, false);
  }, [order]);

  const value: GalleryValue = {
    animalId,
    name,
    canEdit,
    photos,
    shown: Math.min(shown, Math.max(0, photos.length - 1)),
    mainId,
    chosenId: chosen?.id ?? null,
    setShown: (index) => {
      setFailed(false);
      setShown(index);
    },
    go: (index) => scrollTo(index, true),
    view: (id) => {
      setFailed(false);
      setViewing(id);
    },
    pick: setPicking,
    addMany: (files, milestone) => setBatch({ files, milestone }),
    added,
    setTrack: (element) => {
      track.current = element;
    },
    choose: (id) => {
      setFailed(false);
      setChosen({ id, over: savedMainId });
      startChoosing(async () => {
        const saved = await chooseMainPhoto(animalId, id).catch(() => false);
        if (!saved) {
          setChosen(null);
          setFailed(true);
        }
      });
    },
    choosing,
    failed,
  };

  return (
    <GalleryContext value={value}>
      {children}
      <PhotoViewer
        animalId={animalId}
        name={name}
        photos={photos}
        openId={viewing}
        mainId={mainId}
        canEdit={canEdit}
        choosing={choosing}
        failed={failed}
        today={today}
        onShow={value.view}
        onSwap={setPicking}
        onChoose={value.choose}
        onClose={() => {
          // El carrusel del perfil se queda en la última que se vio.
          const index = photos.findIndex((photo) => photo.id === viewing);
          if (index >= 0) scrollTo(index, false);
          setViewing(null);
        }}
      />
      <PhotoPicker
        animalId={animalId}
        photos={photos}
        target={picking}
        canEdit={canEdit}
        onView={(id) => {
          setPicking(null);
          value.view(id);
        }}
        onClose={() => setPicking(null)}
      />
      <AddMany
        animalId={animalId}
        batch={batch}
        photos={photos}
        today={today}
        onDone={(ids) => {
          setBatch(null);
          if (ids.length === 0) return;
          setAdded(new Set(ids));
          // Se ve el resultado, no la hoja desde la que se agregaron.
          setPicking(null);
        }}
      />
    </GalleryContext>
  );
}

/** La foto grande del perfil; con más de una, un carrusel que se desliza. */
export function PhotoCarousel({
  className,
  showAge = false,
}: {
  className?: string;
  /** La edad de ese día sobre la foto; en el perfil va en su pie (PhotoCaption). */
  showAge?: boolean;
}) {
  const t = getMessages().gallery;
  const { animalId, name, photos, shown, mainId, setShown, go, view, setTrack } = useGallery();
  const mainAlt = getMessages().animalProfile.photoAlt(name);
  const track = useRef<HTMLDivElement>(null);
  const many = photos.length > 1;

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const update = () => {
      if (element.clientWidth > 0) setShown(Math.round(element.scrollLeft / element.clientWidth));
    };
    element.addEventListener("scroll", update, { passive: true });
    return () => element.removeEventListener("scroll", update);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setShown solo usa funciones de estado.
  }, [many]);

  const age = showAge ? photos[shown]?.age : null;
  // Con clave: al cambiar de foto, la edad entra de nuevo.
  const legend = age ? (
    <span key={`${shown}${age}`} className={styles.age}>
      {age}
    </span>
  ) : null;

  if (!many) {
    const only = photos[0];
    const picture = <PetPhoto id={animalId} name={name} url={only?.large ?? null} alt={mainAlt} className={className} />;
    if (!only) return picture;
    return (
      <>
        <button type="button" className={styles.single} aria-label={t.open(mainAlt)} aria-haspopup="dialog" onClick={() => view(only.id)}>
          {picture}
        </button>
        {legend}
      </>
    );
  }
  return (
    <>
      <div
        ref={(element) => {
          track.current = element;
          setTrack(element);
        }}
        className={styles.track}
        role="region"
        aria-label={t.carousel(name)}
      >
        {photos.map((photo, index) => (
          <button
            key={photo.id}
            type="button"
            className={styles.slide}
            aria-label={t.open(photo.id === mainId ? mainAlt : photo.alt)}
            aria-haspopup="dialog"
            // Con el teclado solo se llega a la que se ve.
            tabIndex={index === shown ? 0 : -1}
            onClick={() => view(photo.id)}
          >
            {/* Foto privada: no pasa por la optimización de Next. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.large} alt={photo.id === mainId ? mainAlt : photo.alt} loading={index === shown ? "eager" : "lazy"} />
          </button>
        ))}
      </div>
      <button
        type="button"
        className={styles.arrow}
        data-side="previous"
        aria-label={t.previous}
        onClick={() => go((shown + photos.length - 1) % photos.length)}
      >
        <Icon name="chevronLeft" />
      </button>
      <button
        type="button"
        className={styles.arrow}
        data-side="next"
        aria-label={t.next}
        onClick={() => go((shown + 1) % photos.length)}
      >
        <Icon name="chevronRight" />
      </button>
      {legend}
    </>
  );
}

/** Puntos bajo la foto: cuál se está viendo, sin taparla. */
export function PhotoDots() {
  const { photos, shown } = useGallery();
  if (photos.length < 2) return null;
  return (
    <div className={styles.dots} aria-hidden="true" data-testid="photo-dots">
      {photos.length > MAX_DOTS
        ? getMessages().gallery.short(shown + 1, photos.length)
        : photos.map((photo, index) => <span key={photo.id} className={styles.dot} data-active={index === shown || undefined} />)}
    </div>
  );
}

/** Puntos a la vista en el pie; con más fotos, la ventana de puntos avanza. */
const CAPTION_DOTS = 5;

/** Pie de la foto que se ve: su fecha, la edad de ese día y cuál es. Con más de una, permite hacerla la principal. */
export function PhotoCaption() {
  const t = getMessages().gallery;
  const { photos, shown, mainId, canEdit, choose, choosing, failed, chosenId } = useGallery();
  const photo = photos[shown];
  if (!photo) return <p className={styles.caption}>{t.noPhoto}</p>;
  const many = photos.length > 1;
  const from = Math.max(0, Math.min(shown - 2, photos.length - CAPTION_DOTS));
  const about = photo.detail ? photo.title : photo.age;
  return (
    <div className={styles.caption}>
      <span aria-live="polite">
        {photo.date}
        {about ? ` · ${about}` : null}
        {many ? <span className="visuallyHidden">. {t.position(shown + 1, photos.length)}</span> : null}
        {failed ? <span className={styles.captionError}>{t.mainFailed}</span> : null}
      </span>
      {many && canEdit && photo.id !== mainId ? (
        <button type="button" className={`${styles.makeMain} enter`} disabled={choosing} onClick={() => choose(photo.id)}>
          {t.makeMain}
        </button>
      ) : many && photo.id === chosenId ? (
        <span className={`${styles.isMain} enter`}>
          <Icon name="check" size="sm" />
          {t.main}
        </span>
      ) : null}
      {many ? (
        <span className={styles.captionDots} aria-hidden="true" data-testid="photo-dots">
          {photos.slice(from, from + CAPTION_DOTS).map((item, index) => (
            <span key={item.id} data-active={from + index === shown || undefined} />
          ))}
        </span>
      ) : null}
    </div>
  );
}

/** Miniatura de la pestaña Fotos: al tocarla se abre en grande. */
export function PhotoThumb({
  id,
  label,
  shape,
  fresh = false,
}: {
  id: string;
  label: string;
  /** Con forma orgánica (alterna entre las dos); sin ella, cuadrada y redondeada. */
  shape?: 0 | 1;
  fresh?: boolean;
}) {
  const t = getMessages().gallery;
  const { photos, view, added } = useGallery();
  const photo = photos.find((entry) => entry.id === id);
  if (!photo) return null;
  const isNew = fresh || added.has(id);
  return (
    <button
      type="button"
      className={styles.thumb}
      data-fresh={isNew || undefined}
      aria-label={isNew ? `${t.fresh}. ${t.see(label)}` : t.see(label)}
      aria-haspopup="dialog"
      data-organic={shape !== undefined || undefined}
      onClick={() => view(photo.id)}
    >
      {/* Foto privada: no pasa por la optimización de Next. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.thumbnail} alt="" loading="lazy" style={shape === undefined ? undefined : { clipPath: blobClip(shape) }} />
    </button>
  );
}

/** Bajo la fecha: «Nueva», el festejo al que pertenece o la edad de ese día. */
export function PhotoMark({ id, event, fresh }: { id: string; event: string | null; fresh: boolean }) {
  const { added, photos } = useGallery();
  const isNew = fresh || added.has(id);
  if (!isNew && !event) return <span className={styles.ageThen}>{photos.find((photo) => photo.id === id)?.age}</span>;
  return (
    <span className={styles.mark}>
      <Icon name={isNew ? "sparkles" : "cake"} size="sm" />
      {isNew ? getMessages().gallery.fresh : event}
    </span>
  );
}

/** Festejo con fotos: su portada, sobre un montoncito si hay más. Al tocarla se ven todas. */
export function EventThumb({ milestone, label, event }: PickTarget & { event: NonNullable<EventPhotos> }) {
  const t = getMessages().gallery;
  const { photos, pick, added } = useGallery();
  const cover = photos.find((photo) => photo.id === event.coverId);
  if (!cover) return null;
  const name = t.eventOpen(label, event.count);
  const isNew = event.fresh || photos.some((photo) => photo.milestone === milestone && added.has(photo.id));
  return (
    <div className={styles.stack} data-many={event.count > 1 || undefined}>
      <button
        type="button"
        className={styles.thumb}
        data-fresh={isNew || undefined}
        aria-label={isNew ? `${t.fresh}. ${name}` : name}
        aria-haspopup="dialog"
        onClick={() => pick({ milestone, label })}
      >
        {/* Foto privada: no pasa por la optimización de Next. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cover.thumbnail} alt="" loading="lazy" />
      </button>
    </div>
  );
}

/** Festejo sin foto: subir una o elegirla de su galería. Con la galería vacía, abre directo la cámara o las fotos. */
export function PickTile({ milestone, label, children }: PickTarget & { children: ReactNode }) {
  const { animalId, photos, pick } = useGallery();
  const name = getMessages().gallery.addFor(label);
  if (photos.length === 0) {
    return (
      <AddPhoto animalId={animalId} milestone={milestone} look="tile" label={name}>
        {children}
      </AddPhoto>
    );
  }
  return (
    <button type="button" className={styles.add} aria-label={name} aria-haspopup="dialog" onClick={() => pick({ milestone, label })}>
      {children}
    </button>
  );
}
