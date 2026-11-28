// Preferencias de la vista (cargarPrefs / guardarPrefs del HTML v1), en la misma clave que el archivo recordado.
import { leerPrefs, mezclarPrefs } from "./preferencias";

export interface PrefsVista {
  col: string | null;
  agrupar: boolean;
  orden: string;
  tabs: Record<string, string>;
  /** Panel de filtros abierto; `null` = sin decidir (se abre en pantallas anchas). */
  filtros: boolean | null;
}

export const ORDENES = ["orig", "titulo", "autor", "reciente", "valor"];

export function cargarPrefs(): PrefsVista {
  const p = leerPrefs();
  const tabs: Record<string, string> = {};
  if (p.tabs && typeof p.tabs === "object" && !Array.isArray(p.tabs)) {
    for (const [k, v] of Object.entries(p.tabs as Record<string, unknown>)) if (typeof v === "string") tabs[k] = v;
  }
  return {
    col: typeof p.col === "string" ? p.col : null,
    agrupar: p.agrupar !== false,
    orden: typeof p.orden === "string" && ORDENES.includes(p.orden) ? p.orden : "orig",
    tabs,
    filtros: typeof p.filtros === "boolean" ? p.filtros : null,
  };
}

export function guardarPrefs(p: Partial<PrefsVista>): void { mezclarPrefs(p as Record<string, unknown>); }
