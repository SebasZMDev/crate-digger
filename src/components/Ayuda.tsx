"use client";
import { useDialogo } from "./useDialogo";

const ATAJOS: [React.ReactNode, string][] = [
  [<><kbd>↑</kbd> <kbd>↓</kbd></>, "Pasar al elemento anterior o siguiente"],
  [<><kbd>S</kbd> o <kbd>+</kbd></>, "✓ Subir el elemento con foco"],
  [<><kbd>B</kbd> o <kbd>-</kbd></>, "✕ Bajar el elemento con foco"],
  [<kbd>A</kbd>, "Sumar uno al avance (episodios, volúmenes…)"],
  [<kbd>D</kbd>, "Decidir uno por uno lo que se ve en la lista"],
  [<kbd>Espacio</kbd>, "Seleccionar o quitar de la selección"],
  [<><kbd>Mayús</kbd> + clic</>, "Seleccionar un rango"],
  [<kbd>Intro</kbd>, "Editar el elemento"],
  [<kbd>Supr</kbd>, "Borrar el elemento (o la selección)"],
  [<><kbd>Ctrl</kbd>+<kbd>Z</kbd></>, "Deshacer"],
  [<><kbd>Ctrl</kbd>+<kbd>Y</kbd> / <kbd>Ctrl</kbd>+<kbd>Mayús</kbd>+<kbd>Z</kbd></>, "Rehacer"],
  [<><kbd>1</kbd> … <kbd>9</kbd></>, "Ir a la lista número N"],
  [<><kbd>←</kbd> <kbd>→</kbd></>, "Cambiar de lista (con foco en las pestañas)"],
  [<kbd>/</kbd>, "Buscar"],
  [<kbd>N</kbd>, "Añadir un elemento"],
  [<kbd>Esc</kbd>, "Quitar la selección"],
  [<kbd>?</kbd>, "Esta ayuda"],
];

/** #dlgAyuda: atajos de teclado. */
export function Ayuda({ alCerrar }: { alCerrar(): void }) {
  const ref = useDialogo(() => alCerrar());
  return (
    <dialog id="dlgAyuda" ref={ref} aria-labelledby="dlgAyudaT">
      <div className="dh"><h2 id="dlgAyudaT">Atajos de teclado</h2><button type="button" className="quiet" onClick={() => ref.current?.close()}>Cerrar</button></div>
      <div className="db">
        <dl className="kbd">
          {ATAJOS.map(([k, tx]) => [<dt key={"t" + tx}>{k}</dt>, <dd key={"d" + tx}>{tx}</dd>])}
        </dl>
        <p className="mono" style={{ color: "var(--muted)", fontSize: 12, margin: 0 }}>Con ratón también puedes arrastrar uno o varios elementos seleccionados y soltarlos sobre una pestaña.</p>
      </div>
    </dialog>
  );
}
