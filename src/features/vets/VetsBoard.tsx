"use client";

import Link from "next/link";
import { type ReactNode, ViewTransition } from "react";
import { Icon } from "@/design-system/icons";
import { Block, type BlockTone, Carved, CarvedBlob, Loading, Skeleton } from "@/design-system/patterns";
import { Button } from "@/design-system/primitives";
import { PetPhoto } from "@/features/animals/PetPhoto";
// La misma banda de color que Mis mascotas.
import band from "@/features/animals/PetsBoard.module.css";
import { getMessages } from "@/i18n";
import type { Veterinarian } from "@/server/veterinarians";
import { useVetWindow } from "./useVetWindow";
import { mapHref, telHref, vetIcon, type VetPet } from "./vet-view";
import styles from "./VetsBoard.module.css";

const TONES: readonly BlockTone[] = ["tint", "accent", "cool"];

type Back = { href: string; label: string };

function Board({ back, subtitle, onAdd, children }: { back: Back; subtitle: string; onAdd?: () => void; children: ReactNode }) {
  const t = getMessages().vets;
  return (
    <>
      <Carved className={`${band.band} ${styles.band}`} aria-label={t.title}>
        {/* Lugar de la ilustración 3D (un consultorio). */}
        <CarvedBlob className={band.art}>
          <Icon name="stethoscope" className={styles.artIcon} />
        </CarvedBlob>
        <div className={band.inner}>
          <div className={`${band.head} ${styles.head}`}>
            <Link href={back.href} className={styles.back} aria-label={back.label}>
              <Icon name="arrowLeft" />
            </Link>
            <h1 className={band.title}>{t.title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className={band.tools}>
            <button type="button" className={`${band.add} ${styles.add}`} disabled={!onAdd} onClick={onAdd}>
              <Icon name="plus" />
              {t.add}
            </button>
          </div>
        </div>
        <button type="button" data-cut="pill" className={`${band.corner} ${styles.add}`} disabled={!onAdd} onClick={onAdd}>
          <Icon name="plus" />
          <span>
            {t.addShort}
            <span className="visuallyHidden"> {t.addShortRest}</span>
          </span>
        </button>
      </Carved>
      {children}
    </>
  );
}

/** Tus veterinarios (maqueta aprobada el 26 dic 2026): a quién llamar, dónde está y de qué mascotas es el habitual. */
export function VetsBoard({ vets, pets, back }: { vets: readonly Veterinarian[]; pets: readonly VetPet[]; back: Back }) {
  const t = getMessages().vets;
  const { add, edit, element } = useVetWindow(pets);
  return (
    <Board back={back} subtitle={vets.length > 0 ? t.subtitle : t.emptySubtitle} onAdd={() => add()}>
      {vets.length > 0 ? (
        <ul role="list" className={`${styles.list} enterList`}>
          {vets.map((vet, index) => (
            <ViewTransition key={vet.id} enter="rowIn" exit="rowOut" default="none">
              <li>
                <VetCard vet={vet} pets={pets} tone={TONES[index % TONES.length]!} onEdit={() => edit(vet)} />
              </li>
            </ViewTransition>
          ))}
        </ul>
      ) : (
        <div className={`${styles.empty} enter`}>
          <h2>{t.empty.title}</h2>
          <p>{t.empty.text}</p>
          <Button onClick={() => add()}>
            <Icon name="plus" />
            {t.add}
          </Button>
        </div>
      )}
      {element}
    </Board>
  );
}

function VetCard({ vet, pets, tone, onEdit }: { vet: Veterinarian; pets: readonly VetPet[]; tone: BlockTone; onEdit: () => void }) {
  const t = getMessages().vets;
  const own = pets.filter((pet) => vet.animalIds.includes(pet.id));
  const facts = [
    { icon: "mapPin", label: t.address, value: vet.address },
    { icon: "clock", label: t.hours, value: vet.hours },
    { icon: "phone", label: t.phone, value: vet.phone },
  ] as const;
  return (
    <Block tone={tone} className={styles.card}>
      <div className={styles.cardHead}>
        <span className={styles.icon} aria-hidden="true">
          <Icon name={vetIcon(vet)} />
        </span>
        <div className={styles.name}>
          <h2>{vet.name}</h2>
          {vet.clinic ? <p>{vet.clinic}</p> : null}
        </div>
        <button type="button" className={styles.edit} aria-label={t.edit(vet.name)} aria-haspopup="dialog" onClick={onEdit}>
          <Icon name="pencil" />
        </button>
      </div>
      {vet.emergencies ? (
        <span className={styles.urgent}>
          <Icon name="siren" size="sm" />
          {t.urgent}
        </span>
      ) : null}
      {own.length > 0 ? (
        <div className={styles.habitual}>
          <span className={styles.faces} aria-hidden="true">
            {own.slice(0, 4).map((pet) => (
              <PetPhoto key={pet.id} id={pet.id} name={pet.name} url={pet.photoUrl} className={styles.face} />
            ))}
          </span>
          <p>
            {t.habitualOf} <b>{t.names(own.map((pet) => pet.name))}</b>
          </p>
        </div>
      ) : null}
      {facts.some((fact) => fact.value) ? (
        <ul role="list" className={styles.facts}>
          {facts.map(({ icon, label, value }) =>
            value ? (
              <li key={icon}>
                <Icon name={icon} />
                <span>
                  <span className="visuallyHidden">{label}: </span>
                  {value}
                </span>
              </li>
            ) : null,
          )}
        </ul>
      ) : null}
      {vet.phone || vet.address ? (
        <div className={styles.actions}>
          {vet.phone ? (
            <a href={telHref(vet.phone)} className={styles.action} data-main aria-label={t.callTo(vet.name)}>
              <Icon name="phone" />
              {t.call}
            </a>
          ) : null}
          {vet.address ? (
            <a href={mapHref(vet)} target="_blank" rel="noreferrer" className={styles.action} aria-label={t.directionsTo(vet.name)}>
              <Icon name="mapPin" />
              {t.directions}
            </a>
          ) : null}
        </div>
      ) : (
        <button type="button" className={styles.action} aria-label={t.completeOf(vet.name)} aria-haspopup="dialog" onClick={onEdit}>
          <Icon name="plus" />
          {t.complete}
        </button>
      )}
    </Block>
  );
}

/** La página mientras llegan. */
export function VetsLoading() {
  const t = getMessages().vets;
  return (
    <Board back={{ href: "/agenda", label: t.backToAgenda }} subtitle={t.subtitle}>
      <Loading label={t.loading} className={styles.list}>
        <Skeleton className={styles.cardLoading} />
        <Skeleton className={styles.cardLoading} />
      </Loading>
    </Board>
  );
}
