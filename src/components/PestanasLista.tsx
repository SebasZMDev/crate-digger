import { useEffect, useRef, useState, type RefObject } from "react";
import type { Coleccion } from "@/lib/modelo/tipos";

/** Franja fija (.sticky): pestañas de las listas, búsqueda y botón de filtros. Las pestañas aceptan filas arrastradas. */
export function PestanasLista({ col, tab, cuentas, alIr, q, alBuscar, alLimpiarBusqueda, refBusqueda, alBajar, filtros, nFiltros, alAlternarFiltros, arrastrando, alSoltar }: {
  col: Coleccion;
  tab: string;
  cuentas: Map<string, number>;
  alIr(id: string): void;
  q: string;
  alBuscar(v: string): void;
  alLimpiarBusqueda(): void;
  refBusqueda: RefObject<HTMLInputElement | null>;
  /** ↓ en la búsqueda: pasar a la primera fila. Devuelve false si no hay filas. */
  alBajar(): boolean;
  filtros: boolean;
  nFiltros: number;
  alAlternarFiltros(): void;
  arrastrando: RefObject<number[] | null>;
  alSoltar(ids: number[], lista: string): void;
}) {
  const refTabs = useRef<HTMLDivElement>(null);
  const [dropOn, setDropOn] = useState<string | null>(null);

  // La pestaña activa siempre a la vista (en móvil las pestañas se desplazan)
  useEffect(() => {
    const cont = refTabs.current, t = cont?.querySelector<HTMLElement>(".tab[aria-selected=true]");
    if (!cont || !t) return;
    const a = cont.getBoundingClientRect(), r = t.getBoundingClientRect();
    if (r.left < a.left || r.right > a.right) cont.scrollLeft += r.left - a.left - 24;
  }, [tab, col.id]);

  useEffect(() => {
    const fin = () => setDropOn(null);
    document.addEventListener("dragend", fin);
    return () => document.removeEventListener("dragend", fin);
  }, []);

  const teclaTabs = (ev: React.KeyboardEvent) => {
    const tabs = col.listas; const i = tabs.findIndex((l) => "tab-" + l.id === (document.activeElement as HTMLElement | null)?.id);
    if (i < 0) return;
    let j: number | null = null;
    if (ev.key === "ArrowRight") j = (i + 1) % tabs.length;
    if (ev.key === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
    if (ev.key === "Home") j = 0;
    if (ev.key === "End") j = tabs.length - 1;
    if (j == null) return;
    ev.preventDefault();
    alIr(tabs[j].id);
    document.getElementById("tab-" + tabs[j].id)?.focus();
  };

  return (
    <div className="sticky"><div className="sticky-in">
      <div className="tabs" id="tabs" role="tablist" aria-label="Listas" ref={refTabs} onKeyDown={teclaTabs}>
        {col.listas.map((l, i) => (
          <button key={l.id} type="button" className={"tab" + (dropOn === l.id ? " drop-on" : "")} role="tab" id={"tab-" + l.id}
            aria-selected={l.id === tab} tabIndex={l.id === tab ? 0 : -1} aria-controls="list" title={i < 9 ? "Tecla " + (i + 1) : ""}
            onClick={() => alIr(l.id)}
            onDragOver={(ev) => {
              if (!arrastrando.current || l.id === tab) return;
              ev.preventDefault(); ev.dataTransfer.dropEffect = "move"; setDropOn(l.id);
            }}
            onDragLeave={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) setDropOn((d) => (d === l.id ? null : d)); }}
            onDrop={(ev) => {
              const ids = arrastrando.current; if (!ids) return;
              ev.preventDefault(); arrastrando.current = null; setDropOn(null); alSoltar(ids, l.id);
            }}>
            {l.nombre}<small>{cuentas.get(l.id) || 0}</small>
          </button>
        ))}
      </div>
      <div className="tools">
        <label htmlFor="q" className="sr">Buscar</label>
        <input id="q" ref={refBusqueda} type="search" placeholder="Buscar (/)" autoComplete="off" value={q}
          onChange={(e) => alBuscar(e.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === "ArrowDown" && alBajar()) ev.preventDefault();
            if (ev.key === "Escape" && ev.currentTarget.value) { ev.stopPropagation(); ev.preventDefault(); alLimpiarBusqueda(); }
          }} />
        <button id="btnFiltros" type="button" aria-expanded={filtros} aria-controls="filtros" onClick={alAlternarFiltros}>
          {"Filtros" + (nFiltros ? " (" + nFiltros + ")" : "")}
        </button>
      </div>
    </div></div>
  );
}
