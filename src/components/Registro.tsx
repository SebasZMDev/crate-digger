"use client";
import { useState } from "react";
import type { Coleccion, Registro as TRegistro } from "@/lib/modelo/tipos";
import { fHora, listaDe } from "@/lib/vista/comun";
import { useDialogo } from "./useDialogo";

const TANDA = 200;

/** #dlgReg: movimientos de la colección actual, del más reciente al más viejo, de 200 en 200. */
export function Registro({ col, registro, alCerrar }: { col: Coleccion; registro: TRegistro[]; alCerrar(): void }) {
  const ref = useDialogo(() => alCerrar());
  const [mostrar, setMostrar] = useState(TANDA);
  const ents = registro.filter((r) => r.c === col.id).reverse();
  const nom = (id?: string) => (id && listaDe(col, id)?.nombre) || id || "—";
  const que = (r: TRegistro) => r.tipo === "mover" ? nom(r.de) + " → " + nom(r.a) : r.tipo === "alta" ? "añadido a " + nom(r.a) : r.tipo === "borrar" ? "borrado de " + nom(r.de) : r.tipo;
  return (
    <dialog id="dlgReg" ref={ref} aria-labelledby="dlgRegT">
      <div className="dh"><h2 id="dlgRegT">{"Registro de movimientos (" + ents.length + ")"}</h2><button type="button" className="quiet" onClick={() => ref.current?.close()}>Cerrar</button></div>
      <div className="db">
        <ul className="reg" id="regList">
          {ents.length ? ents.slice(0, mostrar).map((r, i) => (
            <li key={i}><time dateTime={r.t}>{fHora(r.t)}</time><b>{r.titulo || "#" + r.id}</b><br />{que(r)}</li>
          )) : <li>Sin movimientos todavía.</li>}
        </ul>
        <button type="button" id="regMas" hidden={ents.length <= mostrar} onClick={() => setMostrar((n) => n + TANDA)}>Ver más</button>
      </div>
    </dialog>
  );
}
