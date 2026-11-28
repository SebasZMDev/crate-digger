import type { Coleccion, Elemento, Lista, Registro } from "@/lib/modelo/tipos";
import { autor, grupoDe, listaDe, norm, titulo } from "./comun";

export interface VistaUI {
  q: string;
  grupo: string;
  agrupar: boolean;
  orden: string; // "" | "titulo" | "autor" | "reciente" | "valor"
  filtros?: unknown; // reservado; el original solo filtra por `grupo`
}

const BUSQ = new WeakMap<Elemento, string>();
export function textoBusq(col: Coleccion, e: Elemento): string {
  let s = BUSQ.get(e);
  if (s == null) { s = norm(col.campos.map((f) => e.v[f.k] ?? "").join(" ") + " " + (e.nota || "") + " " + (e.fuente || "") + " " + (e.aviso || "")); BUSQ.set(e, s); }
  return s;
}

/** Filas de la lista, ya filtradas y ordenadas, con los encabezados de grupo (índice de la primera fila de cada uno). */
export function visibles(col: Coleccion, lista: Lista, ui: VistaUI, llegada?: Map<number, Registro>): { filas: Elemento[]; grupos: { nombre: string; desde: number }[] } {
  const q = norm(ui.q).trim();
  const palabras = q ? q.split(/\s+/) : [];
  const rows = col.elementos.filter((e) => e.lista === lista.id
    && (!ui.grupo || grupoDe(col, e) === ui.grupo)
    && (!palabras.length || palabras.every((p) => textoBusq(col, e).includes(p))));
  const cmp = (a: string, b: string) => a.localeCompare(b, "es", { sensitivity: "base", numeric: true });
  if (ui.orden === "titulo") rows.sort((a, b) => cmp(titulo(col, a), titulo(col, b)));
  if (ui.orden === "autor") rows.sort((a, b) => cmp(autor(col, a), autor(col, b)) || cmp(titulo(col, a), titulo(col, b)));
  if (ui.orden === "reciente") rows.sort((a, b) => (llegada?.get(b.id)?.t || b.alta || "").localeCompare(llegada?.get(a.id)?.t || a.alta || ""));
  if (ui.orden === "valor") rows.sort((a, b) => (b.valor || 0) - (a.valor || 0));
  const grupos: { nombre: string; desde: number }[] = [];
  if (ui.agrupar && col.agrupar) {
    const orden = new Map<string, number>();
    for (const e of col.elementos) { const g = grupoDe(col, e); if (!orden.has(g)) orden.set(g, orden.size); }
    const pos = new Map(rows.map((e, i) => [e, i]));
    rows.sort((a, b) => orden.get(grupoDe(col, a))! - orden.get(grupoDe(col, b))! || pos.get(a)! - pos.get(b)!);
    rows.forEach((e, i) => { const g = grupoDe(col, e); if (!grupos.length || grupos[grupos.length - 1].nombre !== g) grupos.push({ nombre: g, desde: i }); });
  }
  return { filas: rows, grupos };
}

export function textoBoton(col: Coleccion, l: Lista, dir: "up" | "dn"): string {
  const dest = listaDe(col, dir === "up" ? l.sube : l.baja);
  if (!dest) return "";
  const t = dir === "up" ? l.textoSube : l.textoBaja;
  return (t ? t + " → " : (dir === "up" ? "Subir a " : "Bajar a ")) + dest.nombre;
}
