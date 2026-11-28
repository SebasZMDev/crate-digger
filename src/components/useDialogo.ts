import { useEffect, useRef, useState } from "react";

/**
 * Plomería común de los <dialog>: se abre con showModal() al montarse, Esc lo cierra (nativo),
 * al cerrarse devuelve el foco a quien lo abrió y avisa con el returnValue. El padre lo desmonta en `alCerrar`.
 */
export function useDialogo(alCerrar: (valor: string) => void) {
  const ref = useRef<HTMLDialogElement>(null);
  // quien tenía el foco al pedir el diálogo (en el render, antes de que showModal lo mueva)
  const [opener] = useState(() => (typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null));
  const cerrar = useRef(alCerrar);
  useEffect(() => { cerrar.current = alCerrar; });
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (!d.open) d.showModal();
    const alClose = () => {
      // En modo estricto el efecto se monta dos veces: el close del primer desmontaje llega con el diálogo ya reabierto
      if (d.open) return;
      if (opener && opener.isConnected && opener !== document.body) opener.focus();
      cerrar.current(d.returnValue);
    };
    d.addEventListener("close", alClose);
    return () => { d.removeEventListener("close", alClose); if (d.open) d.close(); };
  }, [opener]);
  return ref;
}
