import { useEffect, useRef } from "react";

/** `n` distingue dos avisos iguales seguidos (cada uno reinicia el tiempo). */
/** `largo`: aviso de error que se lee entero (varias líneas, 10 s). */
export interface MensajeToast { tx: string; deshacer: boolean; n: number; on: boolean; largo?: boolean }

/** #toast: aviso breve; con «Deshacer» dura 6 s, sin él 2,6 s. Con el ratón encima no se va. */
export function Toast({ msg, alDeshacer, alOcultar }: { msg: MensajeToast; alDeshacer(): void; alOcultar(): void }) {
  const t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ocultar = useRef(alOcultar);
  useEffect(() => { ocultar.current = alOcultar; });
  useEffect(() => {
    clearTimeout(t.current);
    if (msg.on) t.current = setTimeout(() => ocultar.current(), msg.largo ? 10000 : msg.deshacer ? 6000 : 2600);
    return () => clearTimeout(t.current);
  }, [msg.n, msg.on, msg.deshacer, msg.largo]);
  return (
    <div id="toast" className={[msg.on && "on", msg.largo && "largo"].filter(Boolean).join(" ") || undefined} role="status" aria-live="polite"
      onMouseEnter={() => clearTimeout(t.current)}
      onMouseLeave={() => { if (msg.on) { clearTimeout(t.current); t.current = setTimeout(() => ocultar.current(), 2500); } }}>
      <span id="toastTx">{msg.tx}</span>
      <button id="toastUndo" type="button" hidden={!msg.deshacer} onClick={() => { alOcultar(); alDeshacer(); }}>Deshacer</button>
    </div>
  );
}
