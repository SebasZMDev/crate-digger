import { useSyncExternalStore } from "react";
import type { Coleccion, DB, Elemento, Registro } from "@/lib/modelo/tipos";
import { aplicar, type Accion } from "./acciones";

export const TOPE_DESHACER = 300;

export interface Estado {
  db: DB;
  archivo: string;
  ix: Map<number, { c: Coleccion; e: Elemento }>;
  llegada: Map<number, Registro>;
  puedeDeshacer: boolean;
  puedeRehacer: boolean;
  /** Etiqueta de lo que desharía / reharía el siguiente paso (para el title de los botones). */
  etiquetaDeshacer: string | null;
  etiquetaRehacer: string | null;
}
export interface OpcionesHacer { etiqueta?: string }
interface Entrada { a: Accion; etiqueta?: string }

/** Índices derivados (reindexar() del HTML). */
export function indexar(db: DB) {
  const ix = new Map<number, { c: Coleccion; e: Elemento }>();
  for (const c of db.colecciones) for (const e of c.elementos) ix.set(e.id, { c, e });
  const llegada = new Map<number, Registro>();
  for (const r of db.registro) {
    if (r.tipo !== "mover") continue;
    const x = ix.get(r.id);
    if (x && x.e.lista === r.a) llegada.set(r.id, r); else if (x) llegada.delete(r.id);
  }
  return { ix, llegada };
}

export function crearStore(db: DB, archivo: string) {
  let undo: Entrada[] = [], redo: Entrada[] = [];
  const subs = new Set<() => void>();
  const estado = (d: DB): Estado => ({ db: d, archivo, ...indexar(d), puedeDeshacer: undo.length > 0, puedeRehacer: redo.length > 0,
    etiquetaDeshacer: undo.length ? undo[undo.length - 1].etiqueta ?? "" : null, etiquetaRehacer: redo.length ? redo[redo.length - 1].etiqueta ?? "" : null });
  let actual = estado(db);
  const poner = (d: DB) => { actual = estado(d); subs.forEach((f) => f()); };

  return {
    get: () => actual,
    subscribe(fn: () => void) { subs.add(fn); return () => { subs.delete(fn); }; },
    hacer(a: Accion, opts: OpcionesHacer = {}) {
      undo.push({ a, etiqueta: opts.etiqueta ?? a.etiqueta });
      if (undo.length > TOPE_DESHACER) undo.shift();
      redo = [];
      poner(aplicar(actual.db, a, "despues"));
    },
    deshacer(): string | null {
      const x = undo.pop(); if (!x) return null;
      redo.push(x); poner(aplicar(actual.db, x.a, "antes")); return x.etiqueta ?? "";
    },
    rehacer(): string | null {
      const x = redo.pop(); if (!x) return null;
      undo.push(x); poner(aplicar(actual.db, x.a, "despues")); return x.etiqueta ?? "";
    },
    reemplazar(nuevo: DB) { undo = []; redo = []; poner(nuevo); },
  };
}
export type Store = ReturnType<typeof crearStore>;

let global: Store | null = null;
export const definirStore = (s: Store) => { global = s; };
export function useStore<T>(selector: (s: Estado) => T, store?: Store): T {
  const s = store ?? global;
  if (!s) throw new Error("Store no inicializado");
  return useSyncExternalStore(s.subscribe, () => selector(s.get()), () => selector(s.get()));
}
