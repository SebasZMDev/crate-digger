import type { EstadoGuardado } from "@/lib/cliente/guardado";

const hhmm = (d: Date) => d.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });

export function Estado({ estado, archivo, alReintentar }: { estado: EstadoGuardado; archivo: string; alReintentar(): void }) {
  const texto = estado.tipo === "pend" ? "Guardando…"
    : estado.tipo === "ok" ? `Guardado ${hhmm(estado.hora)}`
    : "No se pudo guardar · reintentar";
  return (
    <button id="estado" type="button" className={estado.tipo}
      title={estado.tipo === "err" ? `No se pudo guardar: ${estado.mensaje}` : `Estado del guardado · ${archivo}`}
      onClick={estado.tipo === "err" ? alReintentar : undefined}>
      <span className="dot" aria-hidden="true" /><span id="estadoTx" aria-live="polite">{texto}</span>
    </button>
  );
}
