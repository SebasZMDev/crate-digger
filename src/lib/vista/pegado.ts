import type { Coleccion, Elemento } from "@/lib/modelo/tipos";
import { buscarRepetidos, claveAutor, claveTitulo } from "./repetidos";

export type ItemPegado = { grupo: string; t?: undefined; a?: undefined } | { t: string; a: string; grupo: string };

/** Una entrada por línea: encabezado de grupo (`{ grupo }`) o elemento (`{ t, a, grupo }`). */
export function parsearPegado(_col: Coleccion, tx: string): ItemPegado[] {
  const lineas = tx.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const conGuion = lineas.some((s) => /^[-•*]\s+/.test(s));
  const out: ItemPegado[] = []; let grupo = "";
  for (let s of lineas) {
    if (conGuion && !/^[-•*]\s+/.test(s)) { grupo = s.replace(/\s*\(\d+\)\s*$/, ""); out.push({ grupo }); continue; }
    s = s.replace(/^[-•*]\s+/, "").replace(/^\d+[.)]\s+/, "");
    let t = s, a = "";
    const em = s.lastIndexOf(" — ");
    if (em > 0) { t = s.slice(0, em); a = s.slice(em + 3); }
    else { const c = s.lastIndexOf(": "); if (c > 0) { t = s.slice(0, c); a = s.slice(c + 2); } }
    out.push({ t: t.trim(), a: a.trim(), grupo });
  }
  return out;
}

export interface OpcionesPegado { omitir: boolean; gTodos: string } // casilla «omitir repetidos» y «grupo para todos»
export type ItemPegadoRev = { grupo: string; t?: undefined } | {
  t: string; a: string; grupo: string; ds: { e: Elemento; nivel: "igual" | "parecido" }[];
  igual: boolean; saltar: boolean; g: string;
};

/** Parte pura de itemsPegado: marca repetidos (en la colección o dentro del propio pegado). */
export function itemsPegado(col: Coleccion, tx: string, opts: OpcionesPegado): ItemPegadoRev[] {
  const omitir = opts.omitir, gTodos = (opts.gTodos || "").trim();
  const vistos = new Set<string>();
  return parsearPegado(col, tx).map((p): ItemPegadoRev => {
    if (p.t === undefined) return p;
    const ds = buscarRepetidos(col, p.t, p.a, null);
    const igual = ds.some((d) => d.nivel === "igual");
    const kk = claveTitulo(p.t) + "|" + claveAutor(p.a);
    const repEnPegado = vistos.has(kk); vistos.add(kk);
    return { ...p, ds, igual: igual || repEnPegado, saltar: omitir && (igual || repEnPegado), g: gTodos || p.grupo };
  });
}
