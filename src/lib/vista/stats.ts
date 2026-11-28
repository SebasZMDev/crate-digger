import type { Campo, Coleccion, Registro } from "@/lib/modelo/tipos";
import { grupoDe } from "./comun";

export interface DatosStats {
  total: number; porLista: [string, number][]; fg: Campo | undefined; grupos: [string, number][];
  val: number; media: number; porValor: [string, number][];
  meses: { k: string; d: Date; n: number }[]; esteAno: number; metas: Set<string>; enCurso: number;
}

/** `registro` (DB.registro) y `hoy` se pasan explícitos: el original leía el global y `new Date()`. */
export function datosStats(col: Coleccion, registro: Registro[], hoy: Date = new Date()): DatosStats {
  const els = col.elementos;
  const porLista: [string, number][] = col.listas.map((l) => [l.nombre, els.filter((e) => e.lista === l.id).length]);
  const fg = col.agrupar ? col.campos.find((f) => f.k === col.agrupar) : undefined;
  let grupos: [string, number][] = [];
  if (fg) {
    const m = new Map<string, number>(); for (const e of els) { const g = grupoDe(col, e); m.set(g, (m.get(g) || 0) + 1); }
    grupos = [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"));
    if (grupos.length > 8) { const resto = grupos.slice(7).reduce((t, g) => t + g[1], 0); grupos = grupos.slice(0, 7).concat([["Otros (" + (grupos.length - 7) + ")", resto]]); }
  }
  const val = els.filter((e) => e.valor);
  const media = val.length ? val.reduce((t, e) => t + e.valor!, 0) / val.length : 0;
  const porValor: [string, number][] = [5, 4, 3, 2, 1].map((n) => [n + " ★", val.filter((e) => e.valor === n).length]);
  // terminados: movimientos que llegaron a la lista de hechos o a la de favoritos
  const metas = new Set<string>([col.listas[0]?.id, col.listas[1]?.id].filter((x): x is string => !!x));
  const meses: { k: string; d: Date; n: number }[] = [];
  for (let i = 11; i >= 0; i--) { const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1); meses.push({ k: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"), d, n: 0 }); }
  const ix = new Map(meses.map((m) => [m.k, m]));
  let esteAno = 0;
  for (const r of registro) {
    if (r.c !== col.id || r.tipo !== "mover" || !metas.has(r.a!) || metas.has(r.de!)) continue;
    const m = ix.get(r.t.slice(0, 7)); if (m) m.n++;
    if (r.t.slice(0, 4) === String(hoy.getFullYear())) esteAno++;
  }
  const enCurso = els.filter((e) => e.lista === "encurso").length;
  return { total: els.length, porLista, fg, grupos, val: val.length, media, porValor, meses, esteAno, metas, enCurso };
}
