"use client";
import { useEffect, useRef } from "react";

/** Con `legible` en false el archivo del disco no es JSON válido: solo se puede quedar con lo propio. */
export function DialogoConflicto({ archivo, legible = true, alResolver }: {
  archivo: string; legible?: boolean; alResolver(quedarmeConLoMio: boolean): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="dlgConflictoT" onCancel={(e) => e.preventDefault()}>
      <div className="dh"><h2 id="dlgConflictoT">El archivo cambió</h2></div>
      <div className="db">
        {legible
          ? <p>«{archivo}» cambió fuera de la app desde la última vez que la usaste. ¿Qué versión conservas?</p>
          : <p>«{archivo}» cambió fuera de la app y ahora no es JSON válido, así que no se puede abrir. Si te quedas con lo tuyo,
              se guarda una copia del archivo dañado en respaldos/danados/ antes de sobrescribirlo.</p>}
      </div>
      <div className="df">
        {legible && <button type="button" onClick={() => alResolver(false)}>Usar la versión del disco</button>}
        <button type="button" className="primary" onClick={() => alResolver(true)}>Quedarme con lo mío</button>
      </div>
    </dialog>
  );
}
