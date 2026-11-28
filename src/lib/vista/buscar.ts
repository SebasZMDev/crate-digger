import type { Coleccion } from "@/lib/modelo/tipos";
import { BUSCAR } from "@/lib/modelo/plantillas";

/** Enlaces «Buscar en…» (el original devolvía HTML; aquí, datos para que la UI los pinte). */
export function enlacesBuscar(col: Coleccion, t?: string, a?: string): { nombre: string; url: string }[] {
  const sitios = BUSCAR[col.id]; t = (t || "").trim();
  if (!sitios || !t) return [];
  return sitios.map(([nombre, u, conAutor]) => ({ nombre, url: u.replace("%s", encodeURIComponent(conAutor && a ? t + " " + a.trim() : t)) }));
}
