import type { ReactNode } from "react";
import { Luna } from "./Luna";

/** Barra superior (.top > .bar1): marca y selector de colección, archivo y estado del guardado, deshacer, rehacer, Añadir y Menú. */
export function Cabecera({ coleccion, archivo, estado, deshacer, rehacer, alAnadir, alMenu }: {
  coleccion?: ReactNode;
  archivo?: ReactNode;
  estado?: ReactNode;
  deshacer?: { etiqueta: string | null; alPulsar(): void };
  rehacer?: { etiqueta: string | null; alPulsar(): void };
  alAnadir?(): void;
  alMenu?(): void;
}) {
  return (
    <div className="top"><div className="bar1">
      <div className="brand"><Luna />{coleccion}</div>
      {archivo}
      {estado}
      {deshacer && rehacer && (
        <div className="acts-top">
          <button id="btnUndo" type="button" aria-label="Deshacer (Ctrl+Z)" disabled={deshacer.etiqueta == null}
            title={deshacer.etiqueta != null ? "Deshacer: " + deshacer.etiqueta : "Deshacer (Ctrl+Z)"} onClick={deshacer.alPulsar}>
            ↶<span className="lbl-wide"> Deshacer</span>
          </button>
          <button id="btnRedo" type="button" aria-label="Rehacer (Ctrl+Y)" disabled={rehacer.etiqueta == null}
            title={rehacer.etiqueta != null ? "Rehacer: " + rehacer.etiqueta : "Rehacer (Ctrl+Y)"} onClick={rehacer.alPulsar}>↷</button>
          {alAnadir && <button id="btnAdd" type="button" className="primary" title="Añadir (N)" onClick={alAnadir}>Añadir</button>}
          {alMenu && <button id="btnMenu" type="button" aria-haspopup="dialog" onClick={alMenu}>Menú</button>}
        </div>
      )}
    </div></div>
  );
}
