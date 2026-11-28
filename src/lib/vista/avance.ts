import type { Coleccion, Elemento } from "@/lib/modelo/tipos";
import { campoTotal } from "@/lib/modelo/plantillas";

/** Avance de un elemento; `null` si la colección no lleva avance. */
export function textoAvance(col: Coleccion, e: Elemento): { n: number; tot: number; txt: string; pct: number } | null {
  const f = campoTotal(col, e); if (!f) return null;
  const tot = Number(e.v[f.k]) || 0; const n = e.avance || 0;
  return { n, tot, txt: n + "/" + (tot || "?") + " " + f.nombre.toLowerCase(), pct: tot ? Math.min(100, Math.round((n / tot) * 100)) : 0 };
}
