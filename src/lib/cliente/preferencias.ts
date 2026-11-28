// Preferencias de vista en localStorage (clave del original). Se lee y se mezcla el objeto: no se pisan otras propiedades.
const CLAVE = "listas-zm:vista";

export function leerPrefs(): Record<string, unknown> {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

/** Mezcla `parcial` con lo guardado (nunca reemplaza el objeto entero). */
export function mezclarPrefs(parcial: Record<string, unknown>): void {
  try { localStorage.setItem(CLAVE, JSON.stringify({ ...leerPrefs(), ...parcial })); } catch { /* sin almacenamiento */ }
}

export const archivoRecordado = (): string | null => {
  const a = leerPrefs().archivo;
  return typeof a === "string" ? a : null;
};

export function recordarArchivo(archivo: string): void { mezclarPrefs({ archivo }); }
