import { useSyncExternalStore } from "react";
import { clampSeconds, pause, resume, type Stopwatch, WALK_USUAL_MINUTES, walkedSeconds } from "@/domain/walks/walks";
import type { DiaryPet } from "@/features/diary/DiaryScene";
import type { Marked } from "./actions";

/** El paseo en curso. Vive en el teléfono: sigue ahí al cerrar y volver a abrir la app. */
export type WalkNow = Stopwatch & { id: string; pets: readonly DiaryPet[]; startedAt: number };

/** Uno que ya terminó: recién hecho, por anotar o guardado antes. */
export type WalkDone = {
  id: string;
  kind: "new" | "noted" | "past";
  pets: readonly DiaryPet[];
  startedAt: number;
  seconds: number;
  /** Lo puede corregir y quitar. */
  mine: boolean;
};

export type WalkerOption = DiaryPet & { photoUrl: string | null };
type Choice = { usual: readonly WalkerOption[]; rest: readonly WalkerOption[]; today: readonly WalkDone[] };
export type WalkStep = { name: "who"; choice: Choice; chosen: readonly string[]; /** Alguna vez elegidas: al quitarlas se van animadas. */ seen: readonly string[] } | { name: "walk" } | { name: "done"; walk: WalkDone };

type Save = { do: "save"; animalIds: string[]; startedAt: number; seconds: number };
type Remove = { do: "remove" };
/** Lo que falta mandar: se reintenta al volver la conexión o al abrir la app. */
type Pending = Record<string, Save | Remove>;

type State = {
  walk: WalkNow | null;
  step: WalkStep | null;
  /** La ventana está abierta; con un paseo en curso y cerrada, está minimizado. */
  open: boolean;
  /** Hay algo sin guardar porque no hubo conexión. */
  waiting: boolean;
};

const EMPTY: State = { walk: null, step: null, open: false, waiting: false };
let state = EMPTY;
/** Quién tiene la sesión: en un equipo compartido, cada quien ve solo su paseo. */
let owner: string | null = null;
const listeners = new Set<() => void>();

const set = (change: Partial<State>) => {
  state = { ...state, ...change };
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useWalk = (): State => useSyncExternalStore(subscribe, () => state, () => EMPTY);

/** Los segundos del paseo en curso; al estar en marcha, avanza solo. */
export function useWalkSeconds(): number {
  return useSyncExternalStore(subscribeToClock, () => (state.walk ? walkedSeconds(state.walk, Date.now()) : 0), () => 0);
}
function subscribeToClock(listener: () => void) {
  const stop = subscribe(listener);
  // Cuatro veces por segundo: el cambio se ve a tiempo y solo se dibuja si cambió el segundo.
  const timer = setInterval(listener, 250);
  return () => {
    stop();
    clearInterval(timer);
  };
}

/* ---------- Lo guardado en el teléfono ---------- */
const nowKey = () => `paseo:${owner}`;
const pendingKey = () => `paseos-por-guardar:${owner}`;

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sin almacenamiento (modo privado): el paseo sigue mientras la app esté abierta.
  }
}

let pending: Pending = {};
const setPending = (next: Pending) => {
  pending = next;
  write(pendingKey(), Object.keys(next).length > 0 ? next : null);
};
const setWalk = (walk: WalkNow | null, change: Partial<State> = {}) => {
  write(nowKey(), walk);
  set({ walk, ...change });
};

/** Al saber quién entró, su paseo en curso vuelve y se manda lo que quedó pendiente. */
export function identify(person: string) {
  if (owner === person) return;
  owner = person;
  pending = read<Pending>(pendingKey()) ?? {};
  set({ ...EMPTY, walk: read<WalkNow>(nowKey()) });
  void send();
}

/** Otra pestaña cambió el paseo, o volvió la conexión. */
export function listen() {
  const onStorage = (event: StorageEvent) => {
    if (!owner || event.key !== nowKey()) return;
    const walk = read<WalkNow>(nowKey());
    set({ walk, ...(!walk && state.step?.name === "walk" ? { open: false } : {}) });
  };
  const onOnline = () => void send();
  window.addEventListener("storage", onStorage);
  window.addEventListener("online", onOnline);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("online", onOnline);
  };
}

/* ---------- Lo que hace la persona ---------- */

/** «Paseo» en sus rutinas: a elegir quién va o, si ya hay uno en curso, de vuelta a él. */
export function openWalk(choice: Choice, chosen: readonly string[]) {
  if (state.walk) return set({ step: { name: "walk" }, open: true });
  set({ step: { name: "who", choice, chosen, seen: chosen }, open: true });
}
export const resumeWindow = () => set({ step: { name: "walk" }, open: true });
export const closeWindow = () => set({ open: false });
export const showDone = (walk: WalkDone) => set({ step: { name: "done", walk }, open: true });

/** Siempre queda al menos una. */
export function toggleWalker(id: string) {
  const { step } = state;
  if (step?.name !== "who") return;
  const on = step.chosen.includes(id);
  if (on && step.chosen.length === 1) return;
  const chosen = on ? step.chosen.filter((one) => one !== id) : [...step.chosen, id];
  set({ step: { ...step, chosen, seen: step.seen.includes(id) ? step.seen : [...step.seen, id] } });
}

/** Solo lo que hace falta para dibujarlas: la foto no se guarda en el teléfono. */
const chosenPets = ({ choice, chosen }: Extract<WalkStep, { name: "who" }>): DiaryPet[] =>
  [...choice.usual, ...choice.rest].filter((pet) => chosen.includes(pet.id)).map(({ id, name, sex, careGroup, character, face }) => ({ id, name, sex, careGroup, character, face }));

export function startWalk() {
  const { step } = state;
  if (step?.name !== "who") return;
  const now = Date.now();
  setWalk({ id: crypto.randomUUID(), pets: chosenPets(step), startedAt: now, before: 0, since: now }, { step: { name: "walk" } });
}

/** «Ya regresamos»: se anota solo el tiempo, que termina ahora. */
export function noteWalk() {
  const { step } = state;
  if (step?.name !== "who") return;
  const seconds = WALK_USUAL_MINUTES * 60;
  set({ step: { name: "done", walk: { id: crypto.randomUUID(), kind: "noted", pets: chosenPets(step), startedAt: Date.now() - seconds * 1000, seconds, mine: true } } });
}

export function togglePause() {
  const { walk } = state;
  if (walk) setWalk({ ...walk, ...(walk.since === null ? resume(walk, Date.now()) : pause(walk, Date.now())) });
}

/** Se guarda al terminar, sin esperar a que cierre la ventana: así no se pierde. */
export function finishWalk() {
  const { walk } = state;
  if (!walk) return;
  const done: WalkDone = { id: walk.id, kind: "new", pets: walk.pets, startedAt: walk.startedAt, seconds: walkedSeconds(walk, Date.now()), mine: true };
  setWalk(null, { step: { name: "done", walk: done } });
  saveWalk(done);
}

/** Guarda uno nuevo o su corrección. Lo que se anota después termina ahora: al cambiar cuánto duró, cambia cuándo empezó. */
export function saveWalk(walk: WalkDone, seconds = walk.seconds) {
  const length = clampSeconds(seconds);
  const startedAt = walk.kind === "noted" ? walk.startedAt + (walk.seconds - length) * 1000 : walk.startedAt;
  setPending({ ...pending, [walk.id]: { do: "save", animalIds: walk.pets.map((pet) => pet.id), startedAt, seconds: length } });
  void send();
}
export function removeWalk(id: string) {
  setPending({ ...pending, [id]: { do: "remove" } });
  void send();
}

/* ---------- Mandar lo pendiente, de uno en uno ---------- */
export type Sender = {
  save: (id: string, walk: Omit<Save, "do">) => Promise<{ result: "saved" | "refused" | "failed"; marked: Marked[] }>;
  remove: (id: string, marked: Marked[]) => Promise<"saved" | "refused" | "failed">;
};
let sender: Sender | null = null;
let onRefused: (() => void) | null = null;
export function connect(next: Sender, refused: () => void) {
  sender = next;
  onRefused = refused;
}

/** Las rutinas que marcó cada paseo, para desmarcarlas si se quita. */
const marks = new Map<string, Marked[]>();
let sending = false;

async function send() {
  if (sending || !sender) return;
  sending = true;
  try {
    for (let id = Object.keys(pending)[0]; id; id = Object.keys(pending)[0]) {
      const task = pending[id]!;
      let result: "saved" | "refused" | "failed";
      try {
        if (task.do === "save") {
          const answer = await sender.save(id, { animalIds: task.animalIds, startedAt: task.startedAt, seconds: task.seconds });
          result = answer.result;
          if (answer.marked.length > 0) marks.set(id, answer.marked);
        } else {
          result = await sender.remove(id, marks.get(id) ?? []);
          // Si nunca llegó a guardarse, no hay nada que quitar.
          if (result === "refused") result = "saved";
        }
      } catch {
        result = "failed";
      }
      if (result === "failed") return set({ waiting: true });
      if (result === "refused") onRefused?.();
      // Se corrigió o se quitó mientras tanto: falta mandar lo nuevo.
      if (pending[id] === task) {
        setPending(Object.fromEntries(Object.entries(pending).filter(([key]) => key !== id)));
      }
    }
    if (state.waiting) set({ waiting: false });
  } finally {
    sending = false;
  }
}
