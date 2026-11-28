import { campo, completarIncluidas, PLANTILLAS } from "./plantillas";
import { FORMATO, VERSION, hoyISO } from "./tipos";
import type { Coleccion, DB, Elemento, Lista, Registro } from "./tipos";

export function nuevoDB(): DB {
  return { formato: FORMATO, version: VERSION, creado: hoyISO(), actualizado: hoyISO(), siguienteId: 1, colecciones: [], registro: [] };
}

type Crudo = Record<string, unknown>;

// Lee cualquier formato conocido y devuelve un DB v1. Lanza Error con mensaje en español si no puede.
// No muta la entrada.
export function migrar(entrada: unknown): DB {
  if (!entrada || typeof entrada !== "object") throw new Error("El archivo no tiene un formato reconocible.");
  const raw = structuredClone(entrada) as Crudo;
  if (raw.formato === FORMATO || Array.isArray(raw.colecciones)) {
    const v = Number(raw.version || 0);
    if (v > VERSION) throw new Error("Este archivo es de una versión más nueva de Crate Digger (v" + v + "). Actualiza la app.");
    // if (v < 2) db = migrarV1aV2(db);   // futuras versiones se encadenan aquí
    return completarIncluidas(normalizarV1(raw));
  }
  if (raw.formato === "listas-zm-export" || Array.isArray(raw.mi_playlist)) return completarIncluidas(desdePrototipo(raw));
  throw new Error("El archivo no tiene un formato reconocible.");
}

interface ItemPrototipo {
  id?: number;
  title?: string;
  artist?: string;
  album?: string;
  genre?: string;
  base?: boolean;
  note?: string;
  match?: string;
  movido?: { fecha?: string; desde?: string };
}

// Exportación del prototipo de canciones (listas-zm-export) -> v1
export function desdePrototipo(raw: Crudo): DB {
  const MAPA: Record<string, string> = { mi_playlist: "playlist", web_escuche_no_en_playlist: "web", escuchare_mas_adelante: "later", propuestas: "prop", descartadas: "drop" };
  const ORDEN = ["mi_playlist", "web_escuche_no_en_playlist", "escuchare_mas_adelante", "propuestas", "descartadas"];
  const p = PLANTILLAS.canciones();
  const ids = ["playlist", "web", "later", "prop", "drop"];
  const remap: Record<string, string> = { top: "playlist", hecho: "web", despues: "later", propuestas: "prop", descartados: "drop", "": "" };
  // Textos exactos del prototipo
  const AYUDA: Record<string, string> = {
    playlist: "Lo que ya tienes en Vitrola. Lo que subas con ✓ desde Las que sí escuché aparece aquí con su fecha.",
    web: "Irán en la web y aún no están en tu playlist. ✓ = ya la metí a mi playlist. ✕ = aún no la escucho.",
    later: "Aún no las escuchas. ✓ = ya la escuché. ✕ = descartarla.",
    prop: "Sugeridas por Claude, sin revisar. ✓ = la escuché. ✕ = escucharla más adelante.",
    drop: "No te interesan. ✓ = recuperarla en Escucharé más adelante.",
  };
  const TS: Record<string, string> = { prop: "La escuché", later: "Ya la escuché", web: "La metí a mi playlist", drop: "Recuperar" };
  const TB: Record<string, string> = { prop: "Escucharla más adelante", later: "Descartar", web: "Aún no la escucho", playlist: "La saqué de mi playlist" };
  const listas: Lista[] = p.listas.map((l, i) => ({ ...l, id: ids[i], sube: remap[l.sube], baja: remap[l.baja], ayuda: AYUDA[ids[i]], textoSube: TS[ids[i]] || "", textoBaja: TB[ids[i]] || "" }));
  const db = nuevoDB();
  const col: Coleccion = { id: "canciones", nombre: "Canciones", singular: "canción", textoFecha: p.textoFecha, agrupar: "genre", campos: p.campos, listas, elementos: [] };
  let maxId = 0;
  const sinId: Elemento[] = [];
  const duenos = new Map<Registro, Elemento>();
  for (const key of ORDEN) for (const it of ((raw[key] as ItemPrototipo[] | undefined) || [])) {
    const conId = Number.isFinite(it.id);
    const e: Elemento = { id: conId ? (it.id as number) : 0, lista: MAPA[key], v: { title: it.title || "", artist: it.artist || "", album: it.album || "", genre: it.genre || "" } };
    if (it.base) e.base = true;
    if (it.note) e.nota = it.note;
    if (it.match) e.aviso = it.match;
    if (conId) maxId = Math.max(maxId, e.id); else sinId.push(e);
    col.elementos.push(e);
    if (it.movido && it.movido.fecha) {
      const r: Registro = { t: new Date(it.movido.fecha).toISOString(), c: col.id, id: e.id, tipo: "mover", de: MAPA[it.movido.desde ?? ""] || it.movido.desde, a: e.lista, titulo: e.v.title as string };
      db.registro.push(r);
      duenos.set(r, e);
    }
  }
  for (const e of sinId) e.id = ++maxId;
  for (const r of db.registro) r.id = duenos.get(r)!.id;
  // ids repetidos: se renumeran los que chocan
  const vistos = new Set<number>();
  for (const e of col.elementos) { if (vistos.has(e.id)) e.id = ++maxId; vistos.add(e.id); }
  db.registro.sort((a, b) => a.t.localeCompare(b.t));
  db.siguienteId = maxId + 1;
  db.colecciones.push(col);
  return db;
}

export function normalizarV1(db: Crudo): DB {
  const out: DB = { formato: FORMATO, version: VERSION, incluidas: Array.isArray(db.incluidas) ? (db.incluidas as string[]) : [], creado: (db.creado as string) || hoyISO(), actualizado: (db.actualizado as string) || hoyISO(), siguienteId: Number(db.siguienteId) || 1, colecciones: [], registro: Array.isArray(db.registro) ? (db.registro as Registro[]) : [] };
  let maxId = 0;
  for (const c of ((db.colecciones as Partial<Coleccion>[] | undefined) || [])) {
    const col = { ...c, campos: Array.isArray(c.campos) && c.campos.length ? c.campos : [campo("title", "Título")], listas: Array.isArray(c.listas) ? c.listas : [], elementos: Array.isArray(c.elementos) ? c.elementos : [] } as Coleccion;
    if (!col.listas.length) col.listas = [{ id: "l1", nombre: "Lista", ayuda: "", sube: "", baja: "", textoSube: "", textoBaja: "", marca: "", base: false }];
    for (const e of col.elementos) { if (!e.v) e.v = {}; maxId = Math.max(maxId, Number(e.id) || 0); }
    out.colecciones.push(col);
  }
  out.siguienteId = Math.max(out.siguienteId, maxId + 1);
  return out;
}
