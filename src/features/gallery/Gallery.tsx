"use client";

import Link from "next/link";
import {
  createContext,
  type ReactNode,
  use,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { Icon } from "@/design-system/icons";
import { ButtonLink } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
import { chooseMainPhoto } from "@/features/animals/photo-actions";
import { getMessages } from "@/i18n";
import styles from "./Gallery.module.css";

/** Una foto con sus textos ya listos. */
export type PhotoView = {
  id: string;
  large: string;
  thumbnail: string;
  /** «3 años», «5 meses» o el día en que se agregó. */
  title: string;
  /** Día del festejo («22 dic 2026»), o null. */
  detail: string | null;
  alt: string;
};

type GalleryContext = {
  animalId: string;
  name: string;
  canEdit: boolean;
  photos: PhotoView[];
  shown: number;
  mainId: string | null;
  setShown: (index: number) => void;
  go: (index: number, options?: { reveal?: boolean }) => void;
  setTrack: (element: HTMLDivElement | null) => void;
  choose: () => void;
  choosing: boolean;
  failed: boolean;
};

const Context = createContext<GalleryContext | null>(null);

function useGallery(): GalleryContext {
  const value = use(Context);
  if (!value) throw new Error("Falta <GalleryProvider>");
  return value;
}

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
  children: ReactNode;
}) {
  const track = useRef<HTMLDivElement | null>(null);
  // El orden no cambia mientras se está en el perfil: elegir otra principal no mueve las fotos de lugar.
  const [order, setOrder] = useState(() => incoming.map((photo) => photo.id));
  const [shown, setShown] = useState(() => Math.max(0, incoming.findIndex((photo) => photo.id === initialId)));
  const [chosen, setChosen] = useState<{ id: string; over: string | null } | null>(null);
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

  const value: GalleryContext = {
    animalId,
    name,
    canEdit,
    photos,
    shown: Math.min(shown, Math.max(0, photos.length - 1)),
    mainId,
    setShown: (index) => {
      setFailed(false);
      setShown(index);
    },
    go: (index, { reveal = false } = {}) => {
      scrollTo(index, true);
      if (photos.length < 2) setShown(0);
      if (reveal) {
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        track.current?.scrollIntoView({ block: "nearest", behavior: calm ? "instant" : "smooth" });
      }
    },
    setTrack: (element) => {
      track.current = element;
    },
    choose: () => {
      const photo = photos[shown];
      if (!photo) return;
      setFailed(false);
      setChosen({ id: photo.id, over: savedMainId });
      startChoosing(async () => {
        const saved = await chooseMainPhoto(animalId, photo.id).catch(() => false);
        if (!saved) {
          setChosen(null);
          setFailed(true);
        }
      });
    },
    choosing,
    failed,
  };

  return <Context value={value}>{children}</Context>;
}

/** La foto grande del perfil; con más de una, un carrusel que se desliza. */
export function PhotoCarousel({ className }: { className?: string }) {
  const t = getMessages().gallery;
  const { animalId, name, photos, shown, mainId, canEdit, setShown, go, setTrack } = useGallery();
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

  if (!many) {
    return (
      <PetPhoto id={animalId} name={name} url={photos[0]?.large ?? null} alt={mainAlt} className={className} />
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
        tabIndex={0}
      >
        {photos.map((photo, index) => (
          // Foto privada: no pasa por la optimización de Next.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={photo.id}
            src={photo.large}
            alt={photo.id === mainId ? mainAlt : photo.alt}
            loading={index === shown ? "eager" : "lazy"}
            className={styles.slide}
          />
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
      <div className={styles.dots} data-raised={canEdit || undefined} aria-hidden="true" data-testid="photo-dots">
        {photos.length > MAX_DOTS
          ? t.short(shown + 1, photos.length)
          : photos.map((photo, index) => <span key={photo.id} className={styles.dot} data-active={index === shown || undefined} />)}
      </div>
    </>
  );
}

/**
 * Pie de la foto que se ve: qué es y si es la principal. Solo con más de una
 * foto. Va dos veces en la página y cada tamaño muestra una: bajo la foto en
 * escritorio (`wide`) y bajo el nombre en móvil (`compact`).
 */
export function PhotoCaption({ placement }: { placement: "wide" | "compact" }) {
  const t = getMessages().gallery;
  const { photos, shown, mainId, canEdit, choose, choosing, failed } = useGallery();
  const photo = photos[shown];
  if (photos.length < 2 || !photo) return null;
  return (
    <div className={styles.caption} data-placement={placement}>
      <div aria-live="polite">
        <b className={styles.captionTitle}>{photo.title}</b>
        <span className={styles.captionDetail}>
          {photo.detail ? <span>{photo.detail}</span> : null}
          <span className={styles.captionPosition}>{t.position(shown + 1, photos.length)}</span>
        </span>
        {failed ? <span className={styles.captionError}>{t.mainFailed}</span> : null}
      </div>
      {photo.id === mainId ? (
        <span className={styles.main}>
          <Icon name="check" size="sm" />
          {t.main}
        </span>
      ) : canEdit ? (
        <button type="button" className={styles.useAsMain} disabled={choosing} onClick={choose}>
          {t.useAsMain}
        </button>
      ) : null}
    </div>
  );
}

/** Miniatura de la pestaña Fotos: al tocarla, el carrusel va a esa foto. */
export function PhotoThumb({ id, label, fresh = false }: { id: string; label: string; fresh?: boolean }) {
  const t = getMessages().gallery;
  const { photos, go } = useGallery();
  const index = photos.findIndex((photo) => photo.id === id);
  const photo = photos[index];
  if (!photo) return null;
  return (
    <button
      type="button"
      className={styles.thumb}
      data-fresh={fresh || undefined}
      aria-label={fresh ? `${t.fresh}. ${t.see(label)}` : t.see(label)}
      onClick={() => go(index, { reveal: true })}
    >
      {/* Foto privada: no pasa por la optimización de Next. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.thumbnail} alt="" loading="lazy" />
      {fresh ? (
        <span className={styles.fresh}>
          <Icon name="sparkles" size="sm" />
          {t.fresh}
        </span>
      ) : null}
    </button>
  );
}

/** «Ajustar foto»: reencuadrar o quitar la foto que se está viendo. Sin fotos no hay nada que ajustar. */
export function PhotoLink({ round, className }: { round?: boolean; className?: string }) {
  const t = getMessages().animalProfile;
  const { animalId, photos, shown, mainId } = useGallery();
  const photo = photos[shown];
  if (!photo) return null;
  const base = `/mis-mascotas/${animalId}/foto`;
  const href = photo.id !== mainId ? `${base}?foto=${photo.id}` : base;
  return round ? (
    <Link href={href} className={className} aria-label={t.photoAdjust}>
      <Icon name="crop" />
    </Link>
  ) : (
    <ButtonLink href={href} variant="secondary" size="sm" className={className}>
      <Icon name="crop" />
      {t.photoAdjust}
    </ButtonLink>
  );
}
