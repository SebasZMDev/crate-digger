"use client";
import { useRef } from "react";
import { useDialogo } from "./useDialogo";

export type OpcionMenu = "nuevoArchivo" | "importar" | "exportar" | "pegar" | "copiar" | "stats" | "registro" | "editarCol" | "nuevaCol" | "atajos";

/**
 * #dlgMenu. Respecto del HTML v1 faltan «Abrir archivo», «Guardar como» y «Desconectar» (los reemplaza el selector
 * de archivo); «Crear archivo nuevo» e «Importar» crean un archivo en datos/.
 */
export function Menu({ archivo, hayColeccion, alElegir, alCerrar }: {
  archivo: string;
  hayColeccion: boolean;
  alElegir(o: OpcionMenu): void;
  alCerrar(): void;
}) {
  const elegida = useRef<OpcionMenu | null>(null);
  // primero se cierra (el foco vuelve a «Menú») y luego se hace lo elegido
  const ref = useDialogo(() => { const o = elegida.current; alCerrar(); if (o) alElegir(o); });
  const b = (o: OpcionMenu, tx: string, deshabilitado = false) => (
    <button type="button" data-m={o} disabled={deshabilitado} onClick={() => { elegida.current = o; ref.current?.close(); }}>{tx}</button>
  );
  return (
    <dialog id="dlgMenu" ref={ref} aria-labelledby="dlgMenuT">
      <div className="dh"><h2 id="dlgMenuT">Menú</h2><button type="button" className="quiet" onClick={() => ref.current?.close()}>Cerrar</button></div>
      <div className="db">
        <div className="menu-g">
          <h3>Archivo</h3>
          <p id="menuArchivo">{"Conectado a «" + archivo + "». Cada cambio se guarda solo."}</p>
          {b("nuevoArchivo", "Crear archivo nuevo…")}
          {b("importar", "Importar JSON…")}
          {b("exportar", "Exportar JSON (descargar)")}
        </div>
        <div className="menu-g">
          <h3>Colección</h3>
          {b("pegar", "Pegar una lista…", !hayColeccion)}
          {b("copiar", "Copiar esta lista como texto", !hayColeccion)}
          {b("stats", "Estadísticas", !hayColeccion)}
          {b("registro", "Registro de movimientos", !hayColeccion)}
          {b("editarCol", "Editar colección…", !hayColeccion)}
          {b("nuevaCol", "Nueva colección…")}
        </div>
        <div className="menu-g">
          <h3>Ayuda</h3>
          {b("atajos", "Atajos de teclado")}
        </div>
      </div>
    </dialog>
  );
}
