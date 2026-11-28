import type { InfoArchivo } from "@/lib/servidor/archivos";

export function SelectorArchivo({ archivos, actual, deshabilitado, alElegir }: { archivos: InfoArchivo[]; actual: string; deshabilitado: boolean; alElegir(nombre: string): void }) {
  return (
    <select id="archivoSel" aria-label="Archivo" value={actual} disabled={deshabilitado} onChange={(e) => alElegir(e.target.value)}>
      {archivos.map((a) => (
        <option key={a.nombre} value={a.nombre} disabled={!!a.error}>
          {a.error ? `${a.nombre} (${a.error})` : a.nombre}
        </option>
      ))}
    </select>
  );
}
