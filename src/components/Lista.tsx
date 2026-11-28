import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { atajoFila } from "@/lib/cliente/teclado";
import type { Coleccion, Elemento, Lista as TLista, Registro } from "@/lib/modelo/tipos";
import { listaDe, titulo } from "@/lib/vista/comun";
import { Fila } from "./Fila";
import { Luna } from "./Luna";

export const PASO = 250; // filas que se pintan por tanda

export interface AccionesLista {
  /** Mueve y devuelve si hubo cambio (el DOM ya está al día al volver). */
  mover(ids: number[], destino: string): boolean;
  sumar(id: number): void;
  borrar(ids: number[]): void;
  editar?(id: number): void;
  /** Botones del estado vacío de una colección sin nada («Añadir …» y «Pegar una lista»). */
  anadir?(): void;
  pegar?(): void;
  /** Clic o Espacio sobre la casilla de una fila; `rango` = con Mayús. */
  seleccionar(id: number, rango: boolean): void;
  seleccionarVisibles(): void;
  mas(): void;
}

/** <main>: ayuda de la lista, «Decidir uno por uno», «Seleccionar visibles» y las filas (#list) por tandas de 250. */
export function Lista({ col, l, filas, grupos, agrupar, sel, llegada, limite, filtrando, acciones, arrastrando, decidir }: {
  col: Coleccion;
  l: TLista;
  filas: Elemento[];
  grupos: { nombre: string; desde: number }[];
  agrupar: boolean;
  sel: Set<number>;
  llegada: Map<number, Registro>;
  limite: number;
  filtrando: boolean;
  acciones: AccionesLista;
  arrastrando: RefObject<number[] | null>;
  /** Abre «Decidir uno por uno»; sin él, el botón no aparece (puedeDecidir). */
  decidir?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [fino] = useState(() => matchMedia("(pointer:fine)").matches);
  // Esquema estable: cambia solo si cambian los campos o las listas, no los elementos (así no se repintan todas las filas).
  const { id: cid, campos, listas, agrupar: cagr, avance, textoFecha } = col;
  const esquema = useMemo(() => col, [cid, campos, listas, cagr, avance, textoFecha]);
  const n = Math.min(filas.length, limite);
  const queda = filas.length - n;

  const filasDom = () => [...(ref.current?.querySelectorAll<HTMLElement>(".row") ?? [])];
  const enfocarFila = (i: number, clase?: string | null) => {
    const fs = filasDom(); if (!fs.length) return;
    const r = fs[Math.max(0, Math.min(i, fs.length - 1))];
    const b = clase && clase !== "sel" ? r.querySelector<HTMLElement>(`[data-a="${clase}"]`) : null;
    (b || r).focus();
  };
  const focoActual = () => {
    const a = document.activeElement as HTMLElement | null;
    return { habia: !!ref.current?.contains(a), clase: a?.dataset?.a ?? null };
  };
  // Mueve y deja el foco en la fila que queda en el mismo sitio
  const moverConFoco = (id: number, dir: "up" | "dn") => {
    const e = filas.find((x) => x.id === id); if (!e) return;
    const dest = dir === "up" ? l.sube : l.baja;
    if (e.base || !listaDe(col, dest)) return;
    const i = filasDom().findIndex((r) => Number(r.dataset.id) === id);
    const { habia, clase } = focoActual();
    if (!acciones.mover([id], dest)) return;
    if (habia) enfocarFila(i, clase);
  };
  const sumarConFoco = (id: number) => {
    const i = filasDom().findIndex((r) => Number(r.dataset.id) === id);
    const { habia, clase } = focoActual();
    acciones.sumar(id);
    if (!habia) return;
    const fila = ref.current?.querySelector(`.row[data-id="${id}"]`);
    const b = fila?.querySelector<HTMLButtonElement>("[data-a=mas1]");
    if (clase === "mas1" && b?.disabled) { const u = fila?.querySelector<HTMLElement>("[data-a=up]"); if (u) { u.focus(); return; } }
    enfocarFila(i, clase);
  };
  const mas = () => {
    const foco = document.activeElement?.id === "btnMas";
    acciones.mas();
    if (foco) filasDom()[limite]?.focus();
  };
  const masRef = useRef(mas);
  useEffect(() => { masRef.current = mas; });

  // Más filas al acercarse al final
  useEffect(() => {
    const b = document.getElementById("btnMas");
    if (!b || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((ents) => { if (ents.some((x) => x.isIntersecting)) { io.disconnect(); masRef.current(); } }, { rootMargin: "600px" });
    io.observe(b);
    return () => io.disconnect();
  }, [n, queda]);

  const clic = (ev: React.MouseEvent) => {
    const a = (ev.target as HTMLElement).closest<HTMLElement>("[data-a]"); if (!a) return;
    const r = a.closest<HTMLElement>(".row"); if (!r) return;
    const id = Number(r.dataset.id), k = a.dataset.a;
    if (k === "up" || k === "dn") moverConFoco(id, k);
    if (k === "mas1") sumarConFoco(id);
    if (k === "edit") acciones.editar?.(id);
    if (k === "sel") acciones.seleccionar(id, ev.shiftKey);
  };
  const tecla = (ev: React.KeyboardEvent) => {
    const t = ev.target as HTMLElement;
    if (t.matches("input:not([type=checkbox]),select,textarea")) return;
    const r = t.closest<HTMLElement>(".row"); if (!r) return;
    const k = atajoFila(ev, t === r); if (!k) return;
    ev.preventDefault();
    const id = Number(r.dataset.id), fs = filasDom(), i = fs.indexOf(r);
    if (k === "abajo") { if (fs[i + 1]) fs[i + 1].focus(); else document.getElementById("btnMas")?.focus(); }
    else if (k === "arriba") fs[i - 1]?.focus();
    else if (k === "inicio") fs[0].focus();
    else if (k === "fin") fs[fs.length - 1].focus();
    else if (k === "up" || k === "dn") moverConFoco(id, k);
    else if (k === "mas1") sumarConFoco(id);
    else if (k === "sel") acciones.seleccionar(id, false);
    else if (k === "editar") acciones.editar?.(id);
    else if (k === "borrar") {
      const ids = sel.has(id) && sel.size > 1 ? [...sel] : [id];
      const porId = new Map(col.elementos.map((e) => [e.id, e]));
      if (ids.some((x) => porId.get(x)?.base) && !confirm("Hay originales de la lista base en lo que vas a borrar. ¿Borrar igual?")) return;
      acciones.borrar(ids);
      enfocarFila(i);
    }
  };
  // La fila con foco es la única con tabindex 0. Se toca el DOM como en el original:
  // React no vuelve a escribir tabIndex=-1 mientras la prop no cambie.
  const foco = (ev: React.FocusEvent) => {
    const r = (ev.target as HTMLElement).closest<HTMLElement>(".row"); if (!r) return;
    for (const x of ref.current?.querySelectorAll<HTMLElement>('.row[tabindex="0"]') ?? []) if (x !== r) x.tabIndex = -1;
    r.tabIndex = 0;
  };
  const arrastre = (ev: React.DragEvent) => {
    const r = (ev.target as HTMLElement).closest?.<HTMLElement>(".row"); if (!r) return;
    const id = Number(r.dataset.id);
    const ids = sel.has(id) ? [...sel] : [id];
    arrastrando.current = ids;
    const porId = new Map(col.elementos.map((e) => [e.id, e]));
    ev.dataTransfer.effectAllowed = "move";
    ev.dataTransfer.setData("text/plain", ids.map((x) => { const e = porId.get(x); return e ? titulo(col, e) : ""; }).join("\n"));
    r.classList.add("dragging");
  };
  const finArrastre = (ev: React.DragEvent) => {
    (ev.target as HTMLElement).closest?.(".row")?.classList.remove("dragging");
    arrastrando.current = null;
  };

  // Bloques: un .rows por grupo (con su encabezado y la cuenta del grupo entero) o uno solo
  const bloques: React.ReactNode[] = [];
  const fila = (e: Elemento) => <Fila key={e.id} col={esquema} l={l} e={e} sel={sel.has(e.id)} agrupar={agrupar} lleg={llegada.get(e.id)} arrastrable={fino} />;
  if (agrupar && grupos.length) {
    grupos.forEach((g, gi) => {
      if (g.desde >= n) return;
      const hasta = gi + 1 < grupos.length ? grupos[gi + 1].desde : filas.length;
      bloques.push(
        <h2 key={"h" + g.nombre} className="grp" role="presentation">{g.nombre} <span>({hasta - g.desde})</span></h2>,
        <div key={"g" + g.nombre} className="rows" role="none">{filas.slice(g.desde, Math.min(hasta, n)).map(fila)}</div>,
      );
    });
  } else if (n) bloques.push(<div key="rows" className="rows" role="none">{filas.slice(0, n).map(fila)}</div>);

  const vacio = !filas.length;
  return (
    <main id="main">
      <div className="hint"><span id="hint">{l.ayuda || ""}</span><span>
        <button id="btnDecidir" type="button" className="quiet" hidden={!decidir} onClick={decidir}>Decidir uno por uno</button>
        <button id="btnSelTodo" type="button" className="quiet" hidden={vacio} onClick={acciones.seleccionarVisibles}>Seleccionar visibles</button>
      </span></div>
      <div id="list" ref={ref} role={vacio ? undefined : "list"} aria-label="Elementos" aria-labelledby={"tab-" + l.id}
        onClick={clic} onKeyDown={tecla} onFocus={foco} onDragStart={arrastre} onDragEnd={finArrastre}>
        {vacio ? (
          <div className="empty"><Luna style={{ opacity: 0.8 }} />
            <p>{filtrando ? "Nada coincide con el filtro." : !col.elementos.length ? "Aún no hay nada en " + col.nombre + "." : "Esta lista está vacía."}</p>
            {!filtrando && !col.elementos.length && (
              <div className="empty-acc">
                <button type="button" className="primary" data-vacio="anadir" onClick={() => acciones.anadir?.()}>Añadir {col.singular}</button>
                <button type="button" data-vacio="pegar" onClick={() => acciones.pegar?.()}>Pegar una lista</button>
              </div>
            )}
          </div>
        ) : (
          <>
            {bloques}
            {queda > 0 && <button type="button" className="more" id="btnMas" onClick={mas}>Mostrar {Math.min(PASO, queda)} más (quedan {queda})</button>}
          </>
        )}
      </div>
    </main>
  );
}
