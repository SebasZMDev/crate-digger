import { useEffect } from "react";
import type { Coleccion, Lista } from "@/lib/modelo/tipos";
import { listaDe } from "@/lib/vista/comun";

/** #selbar: cuántos hay seleccionados y qué hacer con ellos. */
export function BarraSeleccion({ col, l, n, alMover, alBorrar, alQuitar }: {
  col: Coleccion; l: Lista; n: number;
  alMover(destino: string): void;
  alBorrar(): void;
  alQuitar(): void;
}) {
  useEffect(() => {
    document.body.classList.toggle("has-sel", n > 0);
    return () => document.body.classList.remove("has-sel");
  }, [n]);
  const up = listaDe(col, l.sube), dn = listaDe(col, l.baja);
  return (
    <div id="selbar" hidden={!n} role="region" aria-label="Selección">
      <div className="in">
        <span className="n" id="selN" aria-live="polite">{n ? n + (n === 1 ? " seleccionado" : " seleccionados") : ""}</span>
        <button id="selUp" type="button" className="up-b" hidden={!up} onClick={() => up && alMover(up.id)}>{up ? "✓ " + up.nombre : ""}</button>
        <button id="selDn" type="button" hidden={!dn} onClick={() => dn && alMover(dn.id)}>{dn ? "✕ " + dn.nombre : ""}</button>
        <label htmlFor="selTo" className="sr">Mover selección a</label>
        <select id="selTo" value="" onChange={(e) => { if (e.target.value) alMover(e.target.value); }}>
          <option value="">Mover a…</option>
          {col.listas.filter((x) => x.id !== l.id).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </select>
        <button id="selDel" type="button" className="danger" onClick={alBorrar}>Borrar</button>
        <button id="selClear" type="button" className="quiet" onClick={alQuitar}>Quitar selección</button>
      </div>
    </div>
  );
}
