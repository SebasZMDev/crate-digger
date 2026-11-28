"use client";
import { useEffect, useReducer, useRef } from "react";
import { flushSync } from "react-dom";
import { useStore, type Store } from "@/lib/estado/store";
import type { Coleccion, Lista } from "@/lib/modelo/tipos";
import { enlacesBuscar } from "@/lib/vista/buscar";
import { autor, grupoDe, listaDe, titulo } from "@/lib/vista/comun";
import { textoBoton } from "@/lib/vista/visibles";
import { Luna } from "./Luna";
import { useDialogo } from "./useDialogo";

type Dir = "up" | "dn" | "skip";

/** Se puede decidir si la lista tiene a dónde mover y algo de lo visible no es original (puedeDecidir). */
export function puedeDecidir(col: Coleccion, l: Lista, filas: { base?: boolean }[]): boolean {
  return !!(listaDe(col, l.sube) || listaDe(col, l.baja)) && filas.some((e) => !e.base);
}

/**
 * #dlgDec: modo «Decidir», uno por uno sobre lo que se veía en la lista al abrir (`ids`, sin los originales).
 * Cada decisión pasa por `mover` (guarda y se puede deshacer); Ctrl+Z vuelve a la anterior y deshace su movimiento.
 */
export function Decidir({ store, col, l, ids, mover, deshacer, alCerrar }: {
  store: Store; col: Coleccion; l: Lista; ids: number[];
  mover(ids: number[], destino: string): boolean;
  deshacer(): void;
  alCerrar(): void;
}) {
  const ref = useDialogo(() => alCerrar());
  useStore((s) => s.ix, store); // repinta cuando cambian los datos (el índice se lee al día con store.get())
  const dec = useRef({ i: 0, hist: [] as { i: number; mov: boolean; a: Dir }[], n: { up: 0, dn: 0, skip: 0 } });
  const [, repintar] = useReducer((x: number) => x + 1, 0);
  const refUp = useRef<HTMLButtonElement>(null);
  const refSkip = useRef<HTMLButtonElement>(null);
  const refFin = useRef<HTMLButtonElement>(null);
  const hayUp = !!listaDe(col, l.sube), hayDn = !!listaDe(col, l.baja);

  // actualDec: salta lo que ya no está en la lista (movido o borrado por otro lado)
  const actual = () => {
    const d = dec.current;
    while (d.i < ids.length) { const x = store.get().ix.get(ids[d.i]); if (x && x.e.lista === l.id) return x; d.i++; }
    return null;
  };
  const x = actual(); // como actualDec, avanza sobre lo que ya no está (idempotente si se pinta dos veces)

  // foco inicial (después del showModal de useDialogo) y foco en «Volver a la lista» al terminar
  useEffect(() => { (refUp.current ?? refSkip.current)?.focus(); }, []);
  const fin = !x;
  useEffect(() => { if (fin) refFin.current?.focus(); }, [fin]);

  const decidir = (a: Dir) => {
    const x = actual(); if (!x) return;
    const d = dec.current;
    if (a === "skip") { d.hist.push({ i: d.i, mov: false, a }); d.n.skip++; d.i++; flushSync(repintar); return; }
    const dest = a === "up" ? l.sube : l.baja;
    if (!listaDe(col, dest)) return;
    const i = d.i;
    if (!mover([x.e.id], dest)) return;
    d.hist.push({ i, mov: true, a }); d.n[a]++; d.i = i + 1;
    flushSync(repintar);
  };
  const volver = () => {
    const d = dec.current;
    const h = d.hist.pop(); if (!h) return;
    if (h.mov) deshacer();
    d.n[h.a]--; d.i = h.i;
    flushSync(repintar);
    if (actual() && !ref.current?.contains(document.activeElement)) refSkip.current?.focus();
  };
  const tecla = (ev: React.KeyboardEvent) => {
    if ((ev.target as HTMLElement).closest("a")) return;
    const k = ev.key, mod = ev.ctrlKey || ev.metaKey;
    if (mod && (k === "z" || k === "Z")) { ev.preventDefault(); volver(); return; }
    if (mod || ev.altKey || !actual()) return;
    if ((k === "s" || k === "S" || k === "ArrowRight") && hayUp) { ev.preventDefault(); decidir("up"); }
    else if ((k === "b" || k === "B" || k === "ArrowLeft") && hayDn) { ev.preventDefault(); decidir("dn"); }
    else if (k === " " || k === "ArrowDown" || k === "j") { ev.preventDefault(); decidir("skip"); }
  };

  const total = ids.length, d = dec.current;
  let tarjeta: React.ReactNode;
  if (!x) {
    tarjeta = (
      <div className="dec-fin"><Luna /><h3>Listo</h3>
        <p>{"Revisaste " + total + " " + (total === 1 ? col.singular : "elementos") + ": " + d.n.up + " con ✓, " + d.n.dn + " con ✕ y " + d.n.skip + " saltados."}</p>
        <button type="button" className="primary" ref={refFin} onClick={() => ref.current?.close()}>Volver a la lista</button>
      </div>
    );
  } else {
    const e = x.e;
    const meta = col.campos.slice(1).filter((f) => f.k !== col.agrupar && e.v[f.k] !== "" && e.v[f.k] != null)
      .map((f) => (f.tipo === "numero" && f.k !== "year" ? e.v[f.k] + " " + f.nombre.toLowerCase() : String(e.v[f.k])));
    const tags: React.ReactNode[] = [];
    if (e.nota) tags.push(<span key="nota" className="tag">{e.nota}</span>);
    if (e.aviso) tags.push(<span key="aviso" className="tag warn">ya tienes otra versión: {e.aviso}</span>);
    if (e.valor) tags.push(<span key="valor" className="tag val">{"★".repeat(e.valor)}</span>);
    if (e.fuente) tags.push(<span key="fuente" className="tag dim">vía {e.fuente}</span>);
    const g = col.agrupar ? grupoDe(col, e) : "";
    const bx = enlacesBuscar(col, titulo(col, e), autor(col, e));
    tarjeta = <>
      {g && <div className="g">{g}</div>}
      <h3>{titulo(col, e)}</h3>
      {meta.length > 0 && <div className="meta">{meta.join(" · ")}</div>}
      {tags.length > 0 && <div className="tags">{tags}</div>}
      {bx.length > 0 && <p className="buscar">Buscar en{bx.map((s) => <a key={s.nombre} href={s.url} target="_blank" rel="noopener noreferrer">{s.nombre}<span className="sr"> (abre otra pestaña)</span></a>)}</p>}
    </>;
  }

  return (
    <dialog id="dlgDec" ref={ref} aria-labelledby="decT" onKeyDown={tecla}>
      <div className="dh"><h2 id="decT">{"Decidir · " + l.nombre}</h2><span id="decProg">{x ? (d.i + 1) + " de " + total : total + " de " + total}</span>
        <button type="button" className="quiet" onClick={() => ref.current?.close()}>Terminar</button></div>
      <div className="db dec-b">
        <div id="decCard" className="dec-card" aria-live="polite">{tarjeta}</div>
        <div className="dec-acc" id="decAcc" hidden={!x}>
          <button type="button" className="dn" id="decDn" hidden={!hayDn} onClick={() => decidir("dn")}><span aria-hidden="true">✕</span><small id="decDnT">{hayDn ? textoBoton(col, l, "dn") : ""}</small></button>
          <button type="button" id="decSkip" ref={refSkip} onClick={() => decidir("skip")}><span aria-hidden="true">→</span><small>Saltar</small></button>
          <button type="button" className="up" id="decUp" ref={hayUp ? refUp : undefined} hidden={!hayUp} onClick={() => decidir("up")}><span aria-hidden="true">✓</span><small id="decUpT">{hayUp ? textoBoton(col, l, "up") : ""}</small></button>
        </div>
        <p className="dec-k"><kbd>B</kbd> o <kbd>←</kbd> ✕ · <kbd>Espacio</kbd> saltar · <kbd>S</kbd> o <kbd>→</kbd> ✓ · <kbd>Ctrl+Z</kbd> volver al anterior · <kbd>Esc</kbd> terminar</p>
      </div>
    </dialog>
  );
}
