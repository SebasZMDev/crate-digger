import { clone, hoyISO, type Coleccion, type DB, type Elemento, type Registro } from "@/lib/modelo/tipos";
import { campoTotal } from "@/lib/modelo/plantillas";
import { textoAvance } from "@/lib/vista/avance";

// Una acción guarda el antes y el después de cada elemento o colección que toca,
// y las entradas de registro que añade. Los objetos nunca se mutan: se reemplazan.
export interface CambioEl { c: string; id: number; pos?: number; antes: Elemento | null; despues: Elemento | null }
export interface CambioCol { id: string; pos?: number; antes: Coleccion | null; despues: Coleccion | null }
export interface Accion {
  etiqueta?: string;
  els?: CambioEl[];
  cols?: CambioCol[];
  reg?: Registro[];
  sigId?: { antes: number; despues: number };
  db?: { antes: DB; despues: DB };
}
export type Lado = "antes" | "despues";

export function titulo(col: Coleccion, e: Elemento): string {
  return String(e.v[col.campos[0].k] || "(sin título)");
}

export function buscar(db: DB, id: number): { c: Coleccion; e: Elemento } | undefined {
  for (const c of db.colecciones) {
    const e = c.elementos.find((x) => x.id === id);
    if (e) return { c, e };
  }
  return undefined;
}

/** Aplica una acción y devuelve un DB nuevo; no muta `db`. */
export function aplicar(db: DB, a: Accion, lado: Lado): DB {
  const atras = lado === "antes";
  let out: DB = a.db ? clone(a.db[lado]) : { ...db };
  const colecciones = out.colecciones.slice();
  const cols = a.cols || [];
  for (const ch of atras ? [...cols].reverse() : cols) {
    const obj = ch[lado], i = colecciones.findIndex((c) => c.id === ch.id);
    if (obj == null) { if (i >= 0) colecciones.splice(i, 1); }
    else if (i >= 0) colecciones[i] = obj;
    else colecciones.splice(Math.min(ch.pos ?? colecciones.length, colecciones.length), 0, obj);
  }
  const copiadas = new Set<string>();
  const els = a.els || [];
  for (const ch of atras ? [...els].reverse() : els) {
    const ci = colecciones.findIndex((c) => c.id === ch.c);
    if (ci < 0) continue;
    if (!copiadas.has(ch.c)) { colecciones[ci] = { ...colecciones[ci], elementos: colecciones[ci].elementos.slice() }; copiadas.add(ch.c); }
    const elementos = colecciones[ci].elementos;
    const obj = ch[lado], i = elementos.findIndex((x) => x.id === ch.id);
    if (obj == null) { if (i >= 0) elementos.splice(i, 1); }
    else if (i >= 0) elementos[i] = obj;
    else elementos.splice(Math.min(ch.pos ?? elementos.length, elementos.length), 0, obj);
  }
  out = { ...out, colecciones };
  if (a.reg && a.reg.length) {
    if (atras) { const s = new Set(a.reg); out.registro = out.registro.filter((r) => !s.has(r)); }
    else out.registro = [...out.registro, ...a.reg];
  }
  if (a.sigId) out.siguienteId = a.sigId[lado];
  return out;
}

export function accMover(db: DB, ids: number[], destino: string, etiqueta?: string): Accion | null {
  const t = hoyISO(), els: CambioEl[] = [], reg: Registro[] = [];
  let col: Coleccion | null = null;
  for (const id of ids) {
    const x = buscar(db, id); if (!x) continue;
    col = x.c;
    if (x.e.base) continue;
    if (x.e.lista === destino || !x.c.listas.some((l) => l.id === destino)) continue;
    els.push({ c: x.c.id, id, antes: x.e, despues: { ...x.e, lista: destino } });
    reg.push({ t, c: x.c.id, id, tipo: "mover", de: x.e.lista, a: destino, titulo: titulo(x.c, x.e) });
  }
  if (!els.length || !col) return null;
  const dest = col.listas.find((l) => l.id === destino)!.nombre;
  const tx = etiqueta ?? (els.length === 1 ? "«" + titulo(col, els[0].antes!) + "» → " + dest : els.length + " elementos → " + dest);
  return { etiqueta: tx, els, reg };
}

export function accBorrar(db: DB, ids: number[]): Accion | null {
  const items = ids.map((id) => buscar(db, id)).filter((x): x is { c: Coleccion; e: Elemento } => !!x);
  if (!items.length) return null;
  const t = hoyISO(), els: CambioEl[] = [], reg: Registro[] = [];
  // de mayor a menor posición para que deshacer reinserte en el sitio exacto
  const conPos = items.map((x) => ({ x, pos: x.c.elementos.indexOf(x.e) })).sort((a, b) => b.pos - a.pos);
  for (const { x, pos } of conPos) {
    els.push({ c: x.c.id, id: x.e.id, pos, antes: x.e, despues: null });
    reg.push({ t, c: x.c.id, id: x.e.id, tipo: "borrar", de: x.e.lista, titulo: titulo(x.c, x.e) });
  }
  const etiqueta = items.length === 1 ? "Borrado «" + titulo(items[0].c, items[0].e) + "»" : "Borrados " + items.length + " elementos";
  return { etiqueta, els, reg };
}

/** Los elementos nuevos llegan como Partial<Elemento> (lista, v, ...), igual que en el HTML. */
export function accAnadir(db: DB, colId: string, nuevos: Partial<Elemento>[], etiqueta?: string): Accion {
  const col = db.colecciones.find((c) => c.id === colId);
  if (!col) throw new Error("Colección desconocida: " + colId);
  const t = hoyISO(), els: CambioEl[] = [], reg: Registro[] = [];
  const antesId = db.siguienteId; let sig = antesId;
  for (const n of nuevos) {
    const e = { ...n, id: sig++, alta: t } as Elemento;
    els.push({ c: col.id, id: e.id, antes: null, despues: e });
    reg.push({ t, c: col.id, id: e.id, tipo: "alta", a: e.lista, titulo: titulo(col, e) });
  }
  return { etiqueta, els, reg, sigId: { antes: antesId, despues: sig } };
}

export function accSumarAvance(db: DB, id: number): Accion | null {
  const x = buscar(db, id); if (!x || !campoTotal(x.c)) return null;
  const antes = x.e; const a0 = textoAvance(x.c, antes)!;
  if (a0.tot && a0.n >= a0.tot) return null;
  const despues = { ...antes, avance: a0.n + 1 };
  const a1 = textoAvance(x.c, despues)!;
  const etiqueta = "«" + titulo(x.c, antes) + "»: " + a1.txt + (a1.tot && a1.n >= a1.tot ? ". Completo; ✓ lo da por terminado." : "");
  return { etiqueta, els: [{ c: x.c.id, id, antes, despues }], reg: [] };
}

/**
 * Crear (antes = null), editar o borrar (despues = null) una colección, como el diálogo de colección del HTML v1.
 * Al crear va al final; al borrar guarda su posición para que deshacer la devuelva a su sitio.
 */
export function accColeccion(db: DB, antes: Coleccion | null, despues: Coleccion | null, etiqueta: string): Accion {
  const id = (despues ?? antes)?.id;
  if (!id) throw new Error("Falta la colección");
  const cambio: CambioCol = { id, antes, despues };
  if (!antes) cambio.pos = db.colecciones.length;
  else if (!despues) cambio.pos = db.colecciones.findIndex((c) => c.id === id);
  return { etiqueta, cols: [cambio] };
}

export function accEditar(db: DB, colId: string, antes: Elemento, despues: Elemento): Accion {
  const col = db.colecciones.find((c) => c.id === colId);
  if (!col) throw new Error("Colección desconocida: " + colId);
  const reg: Registro[] = [];
  if (antes.lista !== despues.lista) reg.push({ t: hoyISO(), c: col.id, id: antes.id, tipo: "mover", de: antes.lista, a: despues.lista, titulo: titulo(col, despues) });
  return { etiqueta: "Editado «" + titulo(col, despues) + "»", els: [{ c: col.id, id: antes.id, antes, despues }], reg };
}
