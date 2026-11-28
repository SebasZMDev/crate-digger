import type { Coleccion } from "@/lib/modelo/tipos";

/**
 * Selector de colección (#colSel). En el HTML v1 es un <select> con el nombre de la colección como título;
 * la última opción, «+ Nueva colección…», abre el diálogo de colección sin cambiar la elegida.
 */
export function PestanasColeccion({ colecciones, actual, alElegir, alNueva }: { colecciones: Coleccion[]; actual: string; alElegir(id: string): void; alNueva(): void }) {
  return (
    <>
      <label htmlFor="colSel" className="sr">Colección</label>
      <select id="colSel" value={actual} onChange={(e) => { if (e.target.value === "__nueva") { e.target.value = actual; alNueva(); } else alElegir(e.target.value); }}>
        {colecciones.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        {!actual && <option value="" hidden />}
        <option value="__nueva">+ Nueva colección…</option>
      </select>
    </>
  );
}
