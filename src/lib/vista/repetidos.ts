import type { Coleccion, Elemento } from "@/lib/modelo/tipos";
import { autor, norm, titulo } from "./comun";

const CLAVE = new WeakMap<Elemento, { t: string; a: string }>();
export function claveTitulo(s: string): string {
  let x = norm(s);
  x = x.replace(/\([^)]*\)|\[[^\]]*\]/g, " ");                                     // (2011 Remaster), [Live]
  x = x.replace(/\s[-–—]\s.*\b(remaster\w*|version|live|en vivo|mono|stereo|edit|mix|demo|acoustic|acustic\w*|single|radio)\b.*$/, " ");
  x = x.replace(/\b(feat|ft|featuring)\b.*$/, " ");
  x = x.replace(/\b(19|20)\d\d\b/g, " ");
  x = x.replace(/\b(remaster(ed)?|remasterizad[ao]|live|en vivo|version)\b/g, " ");
  x = x.replace(/[^a-z0-9]+/g, " ").trim();
  x = x.replace(/^(the|a|an|el|la|los|las|le|les)\s+/, "");
  return x;
}
const sinSignos = (s: string) => norm(s).replace(/[^a-z0-9()[\]]+/g, " ").trim();   // "Sing, Sing, Sing" = "Sing Sing Sing"
export const claveAutor = (s: string): string => norm(s).replace(/\b(the|y|and|con|with|feat|ft)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
export function claves(col: Coleccion, e: Elemento): { t: string; a: string } {
  let k = CLAVE.get(e);
  if (!k) { k = { t: claveTitulo(titulo(col, e)), a: claveAutor(autor(col, e)) }; CLAVE.set(e, k); }
  return k;
}
export function buscarRepetidos(col: Coleccion, tituloTx: string, autorTx: string, excluirId?: number | null): { e: Elemento; nivel: "igual" | "parecido" }[] {
  const kt = claveTitulo(tituloTx); if (!kt) return [];
  const ka = claveAutor(autorTx), exactT = sinSignos(tituloTx);
  const out: { e: Elemento; nivel: "igual" | "parecido" }[] = [];
  for (const e of col.elementos) {
    if (e.id === excluirId) continue;
    const k = claves(col, e);
    if (k.t !== kt) continue;
    const igual = sinSignos(titulo(col, e)) === exactT && k.a === ka;
    out.push({ e, nivel: igual ? "igual" : "parecido" });
    if (out.length >= 8) break;
  }
  return out;
}
