import type { DB } from "@/lib/modelo/tipos";
import { listaDe, norm, titulo } from "./comun";
import { textoBusq } from "./visibles";

export type Hallazgo = { archivo: string; id: number; titulo: string; coleccion: string; lista: string };

/** Coincidencias fuera de la pestaña abierta (`aqui`), con las mismas reglas que el buscador de la lista. */
export function buscarEnOtras(fuentes: { archivo: string; db: DB }[], q: string, aqui: { archivo: string; col: string; lista: string }): Hallazgo[] {
  const palabras = norm(q).split(/\s+/).filter(Boolean);
  if (!palabras.length) return [];
  const res: Hallazgo[] = [];
  for (const { archivo, db } of fuentes) for (const col of db.colecciones) for (const e of col.elementos) {
    if (archivo === aqui.archivo && col.id === aqui.col && e.lista === aqui.lista) continue;
    const l = listaDe(col, e.lista);
    if (l && palabras.every((p) => textoBusq(col, e).includes(p))) res.push({ archivo, id: e.id, titulo: titulo(col, e), coleccion: col.nombre, lista: l.nombre });
  }
  return res;
}
