// Guardado en disco vía la API. Sin React: se suscribe al store, espera 250 ms tras el último cambio
// y envía el db actual con un PUT; las escrituras van en cola, una a la vez.
// `base` es la versión del archivo (hash de sus bytes) que este cliente leyó o escribió por última vez.
import type { Store } from "@/lib/estado/store";
import type { DB } from "@/lib/modelo/tipos";

export type EstadoGuardado =
  | { tipo: "pend" }
  | { tipo: "ok"; hora: Date }
  | { tipo: "err"; mensaje: string };

export interface OpcionesGuardado {
  onEstado(e: EstadoGuardado): void;
  /**
   * El archivo cambió en disco: la interfaz debe preguntar y llamar a `resolverConflicto`.
   * `enDisco` es null si el archivo en disco no es JSON válido (solo se puede quedar con lo suyo).
   */
  onConflicto(enDisco: DB | null): void;
}

export const ESPERA_MS = 250;
const url = (archivo: string) => `/api/archivos/${archivo.split("/").map(encodeURIComponent).join("/")}`;

const SUGERIR_EXPORTAR = "Exporta tus cambios (Menú → Exportar JSON) antes de recargar la página, o se perderán.";

// 400 y 404: reintentar no lo arregla (el archivo ya no existe o el del disco no se puede sobrescribir).
async function mensajeDeError(r: Response): Promise<string> {
  const cuerpo = (await r.json().catch(() => null)) as { error?: unknown } | null;
  const delServidor = typeof cuerpo?.error === "string" && cuerpo.error ? cuerpo.error : `El servidor respondió ${r.status}.`;
  return r.status === 400 || r.status === 404 ? `${delServidor} ${SUGERIR_EXPORTAR}` : delServidor;
}

export function iniciarGuardado(store: Store, archivo: string, base: string | null, op: OpcionesGuardado) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cola: Promise<void> = Promise.resolve();
  let guardado: DB = store.get().db; // último db que sabemos igual al del disco
  let enVuelo = false;
  let enConflicto: { enDisco: DB | null; version: string } | null = null;
  let fallo = false;

  const pendiente = () => timer !== undefined || enVuelo || store.get().db !== guardado;

  function programar() {
    op.onEstado({ tipo: "pend" });
    clearTimeout(timer);
    timer = setTimeout(() => { timer = undefined; encolar(); }, ESPERA_MS);
  }
  const encolar = () => { cola = cola.then(guardar); };
  const fallar = (mensaje: string) => { fallo = true; op.onEstado({ tipo: "err", mensaje }); };

  async function guardar(): Promise<void> {
    const db = store.get().db;
    if (enConflicto || db === guardado) return;
    enVuelo = true;
    op.onEstado({ tipo: "pend" });
    try {
      let r: Response;
      try {
        r = await fetch(url(archivo), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ db, base }),
        });
      } catch {
        fallar("No hay conexión con el servidor de la app (¿está corriendo?).");
        return;
      }
      if (r.status === 409) {
        const c = (await r.json()) as { enDisco: DB | null; version: string };
        enConflicto = { enDisco: c.enDisco ?? null, version: c.version };
        op.onConflicto(enConflicto.enDisco);
        return;
      }
      if (!r.ok) { fallar(await mensajeDeError(r)); return; }
      base = ((await r.json()) as { version: string }).version;
      guardado = db;
      fallo = false;
      // Si hubo cambios durante el PUT, sigue otro guardado.
      if (store.get().db !== guardado) programar(); else op.onEstado({ tipo: "ok", hora: new Date() });
    } catch {
      fallar("Respuesta inesperada del servidor.");
    } finally {
      enVuelo = false;
    }
  }

  const desuscribir = store.subscribe(() => {
    if (store.get().db !== guardado && !enConflicto) programar();
  });

  return {
    /** Hay cambios sin guardar, un guardado en curso o un error: para el aviso de `beforeunload`. */
    hayPendientes: () => pendiente() || fallo || enConflicto !== null,
    /** Clic en «reintentar». */
    reintentar() { clearTimeout(timer); timer = undefined; fallo = false; op.onEstado({ tipo: "pend" }); encolar(); },
    /** Sin `enDisco` (JSON roto) solo cabe quedarse con lo propio, aunque se pida lo contrario. */
    resolverConflicto(quedarmeConLoMio: boolean) {
      const c = enConflicto;
      if (!c) return;
      enConflicto = null;
      base = c.version;
      if (quedarmeConLoMio || !c.enDisco) { programar(); return; }
      guardado = c.enDisco;
      store.reemplazar(c.enDisco);
      op.onEstado({ tipo: "ok", hora: new Date() });
    },
    /** Termina lo pendiente (sin dejar de escuchar). Devuelve false si hay error o conflicto, o no se vació. */
    async terminar(): Promise<boolean> {
      for (let i = 0; i < 10; i++) {
        if (enConflicto) return false;
        if (timer !== undefined) { clearTimeout(timer); timer = undefined; encolar(); }
        else if (fallo) encolar();
        await cola;
        if (enConflicto || fallo) return false;
        if (!pendiente()) return true;
      }
      return false;
    },
    /** Deja de escuchar el store (al cambiar de archivo, cuando el nuevo ya está listo). */
    detener() { clearTimeout(timer); timer = undefined; desuscribir(); },
  };
}
export type Guardado = ReturnType<typeof iniciarGuardado>;
