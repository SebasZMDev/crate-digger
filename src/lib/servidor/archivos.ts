// Único módulo que toca el disco. Sin imports de Next para poder probarlo con vitest.
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { migrar } from "@/lib/modelo/migrar";
import type { DB } from "@/lib/modelo/tipos";

export type InfoArchivo = {
  nombre: string;
  colecciones: { id: string; nombre: string; total: number }[];
  actualizado: string | null;
  error?: string;
};

export class NoEncontrado extends Error {
  constructor(nombre: string) { super(`No existe el archivo "${nombre}".`); this.name = "NoEncontrado"; }
}
export class Invalido extends Error {
  constructor(msg: string) { super(msg); this.name = "Invalido"; }
}
export class RespaldoFallido extends Error {
  constructor(msg = "No se pudo crear el respaldo diario; no se guardó.") { super(msg); this.name = "RespaldoFallido"; }
}
export class ErrorDisco extends Error {
  constructor(msg: string) { super(msg); this.name = "ErrorDisco"; }
}
/** `enDisco` es null si el archivo en disco no es JSON válido; `version` es la del disco, para «quedarme con lo mío». */
export class Conflicto extends Error {
  enDisco: DB | null;
  version: string;
  constructor(enDisco: DB | null, version: string) {
    super(enDisco ? "El archivo cambió en disco desde que lo leíste." : "El archivo cambió en disco y ahora no es JSON válido.");
    this.name = "Conflicto";
    this.enDisco = enDisco;
    this.version = version;
  }
}

/** Versión de un archivo: hash de sus bytes exactos. Cualquier edición (aunque no toque `actualizado`) la cambia. */
export const versionDe = (bytes: Buffer | string): string => createHash("sha256").update(bytes).digest("hex");

// Se lee en cada llamada (no al cargar el módulo) para que los tests puedan cambiarlo.
// turbopackIgnore: las rutas son de datos del usuario, no archivos que el build deba rastrear.
const raiz = () => path.resolve(/*turbopackIgnore: true*/ process.env.DATOS_DIR ?? path.join(process.cwd(), "datos"));
const absoluta = (nombre: string) => path.join(/*turbopackIgnore: true*/ raiz(), ...nombre.split("/"));

async function recorrer(base: string, rel: string, salida: string[]): Promise<void> {
  const entradas = await fs.readdir(path.join(base, rel), { withFileTypes: true }).catch(() => []);
  for (const e of entradas) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) {
      if (!rel && e.name === "respaldos") continue;
      await recorrer(base, r, salida);
    } else if (e.isFile() && e.name.endsWith(".json")) salida.push(r);
  }
}

async function nombres(): Promise<string[]> {
  const out: string[] = [];
  await recorrer(raiz(), "", out);
  return out.sort();
}

// migrar() inventa un "actualizado" si falta; para el listado se usa el valor crudo del disco.
const actualizadoCrudo = (raw: unknown): string | null => {
  const a = (raw as { actualizado?: unknown } | null)?.actualizado;
  return typeof a === "string" ? a : null;
};

export async function listarArchivos(): Promise<InfoArchivo[]> {
  const res: InfoArchivo[] = [];
  for (const nombre of await nombres()) {
    try {
      const raw = JSON.parse(await fs.readFile(absoluta(nombre), "utf8"));
      const db = migrar(raw);
      res.push({
        nombre,
        colecciones: db.colecciones.map((c) => ({ id: c.id, nombre: c.nombre, total: c.elementos.length })),
        actualizado: actualizadoCrudo(raw),
      });
    } catch (e) {
      res.push({ nombre, colecciones: [], actualizado: null, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return res;
}

// El nombre solo es válido si coincide exactamente con uno del listado: defensa contra path traversal.
async function validar(nombre: string): Promise<void> {
  if (!(await nombres()).includes(nombre)) throw new NoEncontrado(nombre);
}

/** Lee y migra el archivo; `version` es el hash de los bytes leídos, la base para el próximo guardado. */
export async function leerArchivoConVersion(nombre: string): Promise<{ db: DB; version: string }> {
  await validar(nombre);
  const bytes = await fs.readFile(absoluta(nombre));
  return { db: migrar(JSON.parse(bytes.toString("utf8"))), version: versionDe(bytes) };
}

export async function leerArchivo(nombre: string): Promise<DB> {
  return (await leerArchivoConVersion(nombre)).db;
}

const cadenas = new Map<string, Promise<unknown>>();
function enSerie<T>(nombre: string, f: () => Promise<T>): Promise<T> {
  const prev = cadenas.get(nombre) ?? Promise.resolve();
  const sig = prev.then(f, f);
  const cola = sig.catch(() => {});
  cadenas.set(nombre, cola);
  void cola.then(() => { if (cadenas.get(nombre) === cola) cadenas.delete(nombre); });
  return sig;
}

function fechaLocal(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const prefijo = (nombre: string) => nombre.replace(/\.json$/, "").replaceAll("/", "__");

async function respaldoDiario(nombre: string): Promise<void> {
  const destino = path.join(raiz(), "respaldos", "auto", `${prefijo(nombre)}-${fechaLocal()}.json`);
  try { await fs.access(destino); return; } catch { /* no existe: se crea */ }
  await fs.mkdir(path.dirname(destino), { recursive: true });
  await fs.copyFile(absoluta(nombre), destino);
}

// Copia aparte de un archivo dañado antes de sobrescribirlo: el respaldo diario puede ser de una versión sana anterior.
async function respaldoDanado(nombre: string, bytes: Buffer): Promise<void> {
  const sello = new Date().toISOString().replace(/[:.]/g, "-");
  const destino = path.join(raiz(), "respaldos", "danados", `${prefijo(nombre)}-${sello}.json`);
  await fs.mkdir(path.dirname(destino), { recursive: true });
  await fs.writeFile(destino, bytes, { flag: "wx" });
}

async function escribirAtomico(ruta: string, texto: string): Promise<void> {
  const tmp = `${ruta}.tmp`;
  await fs.writeFile(tmp, texto, "utf8");
  await fs.rename(tmp, ruta);
}

/**
 * Regla de conflicto: `base` es la versión (hash de los bytes) que el cliente leyó o escribió por última vez.
 * Si la del disco es otra, hay conflicto, aunque `actualizado` no haya cambiado, falte o el JSON esté roto
 * (`base === null` significa "nunca lo leí": siempre hay conflicto). Un JSON que migrar() rechaza
 * (p. ej. de una versión futura) no se sobrescribe nunca. Un JSON roto solo se sobrescribe con su versión
 * como base («quedarme con lo mío»), y antes se copia a respaldos/danados/.
 */
export function guardarArchivo(nombre: string, db: DB, base: string | null): Promise<{ actualizado: string; version: string }> {
  return enSerie(nombre, async () => {
    await validar(nombre);
    const ruta = absoluta(nombre);
    let bytes: Buffer;
    try { bytes = await fs.readFile(ruta); } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") throw new NoEncontrado(nombre);
      throw new ErrorDisco("No se pudo leer el archivo en disco; no se guardó.");
    }
    const version = versionDe(bytes);
    let enDisco: DB | null = null;
    let raw: unknown;
    let legible = true;
    try { raw = JSON.parse(bytes.toString("utf8")); } catch { legible = false; }
    if (legible) {
      try { enDisco = migrar(raw); } catch (e) {
        throw new Invalido(`El archivo en disco no se puede interpretar; no se sobrescribe. ${e instanceof Error ? e.message : ""}`.trim());
      }
    }
    if (version !== base) throw new Conflicto(enDisco, version);
    if (!legible) {
      try { await respaldoDanado(nombre, bytes); } catch { throw new RespaldoFallido("No se pudo respaldar el archivo dañado; no se guardó."); }
    }
    try { await respaldoDiario(nombre); } catch { throw new RespaldoFallido(); }
    const actualizado = new Date().toISOString();
    const texto = JSON.stringify({ ...db, actualizado }, null, 2);
    await escribirAtomico(ruta, texto);
    return { actualizado, version: versionDe(texto) };
  });
}

const CARACTERES_PROHIBIDOS = /[:*?"<>|]/;
// Nombres de dispositivo de Windows («con», «nul.json», «com1.txt.json»…): no sirven como archivo ni carpeta.
const RESERVADO_WINDOWS = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

export function crearArchivo(nombre: string, db: DB): Promise<void> {
  if (typeof nombre !== "string" || !nombre.endsWith(".json")) return Promise.reject(new Invalido("El nombre debe terminar en .json."));
  if (nombre.includes("\\") || nombre.includes("\0") || nombre.startsWith("/") || CARACTERES_PROHIBIDOS.test(nombre)) {
    return Promise.reject(new Invalido("Nombre de archivo no válido."));
  }
  const partes = nombre.split("/");
  if (partes.some((p) => p === "" || p === "." || p === ".." || RESERVADO_WINDOWS.test(p))) {
    return Promise.reject(new Invalido("Nombre de archivo no válido."));
  }
  if (partes[0].toLowerCase() === "respaldos") return Promise.reject(new Invalido("No se puede crear dentro de respaldos/."));
  return enSerie(nombre, async () => {
    const destino = absoluta(nombre);
    const rel = path.relative(raiz(), destino);
    if (rel.startsWith("..") || path.isAbsolute(rel)) throw new Invalido("Nombre de archivo fuera de la carpeta de datos.");
    if (await fs.access(destino).then(() => true, () => false)) throw new Invalido("Ya existe un archivo con ese nombre.");
    await fs.mkdir(path.dirname(destino), { recursive: true });
    await escribirAtomico(destino, JSON.stringify(db, null, 2));
  });
}
