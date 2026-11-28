"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { iniciarGuardado, type EstadoGuardado, type Guardado } from "@/lib/cliente/guardado";
import { archivoRecordado, recordarArchivo } from "@/lib/cliente/preferencias";
import * as acciones from "@/lib/estado/acciones";
import { crearStore, definirStore, type Store } from "@/lib/estado/store";
import { rutaApi } from "@/lib/cliente/rutas";
import type { DB } from "@/lib/modelo/tipos";
import type { InfoArchivo } from "@/lib/servidor/archivos";
import { DialogoConflicto } from "./DialogoConflicto";
import { Cabecera } from "./Cabecera";
import { Estado } from "./Estado";
import { Pantalla } from "./Pantalla";
import { SelectorArchivo } from "./SelectorArchivo";

export function App() {
  const [archivos, setArchivos] = useState<InfoArchivo[] | null>(null);
  const [actual, setActual] = useState("");
  const [store, setStore] = useState<Store | null>(null);
  const [estado, setEstado] = useState<EstadoGuardado>({ tipo: "ok", hora: new Date() });
  const [conflicto, setConflicto] = useState<{ legible: boolean } | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  /** Elemento al que saltar cuando se abra su archivo (desde «En otras listas»). */
  const [irA, setIrA] = useState<number | null>(null);
  const legibles = useMemo(() => (archivos ?? []).filter((a) => !a.error).map((a) => a.nombre), [archivos]);
  const generacion = useRef(0);
  const guardado = useRef<Guardado | null>(null);

  // Solo gana la última apertura pedida; el guardador anterior se detiene cuando el nuevo store ya está listo.
  const abrir = useCallback(async (nombre: string, id: number | null = null): Promise<void> => {
    const mia = ++generacion.current;
    try {
      const r = await fetch(rutaApi(nombre));
      if (!r.ok) {
        const cuerpo = (await r.json().catch(() => null)) as { error?: string } | null;
        throw new Error(cuerpo?.error ?? "No se pudo abrir el archivo.");
      }
      const db = (await r.json()) as DB;
      // ETag = versión del archivo (hash de sus bytes): la base para detectar cambios hechos fuera de la app.
      const version = r.headers.get("ETag")?.replace(/^(W\/)?"|"$/g, "") || null;
      const previo = guardado.current;
      if (mia !== generacion.current) return;
      if (previo && !(await previo.terminar())) {
        if (mia === generacion.current) setAviso("Resuelve el guardado antes de cambiar de archivo.");
        return;
      }
      if (mia !== generacion.current) return;
      const s = crearStore(db, nombre);
      definirStore(s);
      if (process.env.NODE_ENV !== "production") Object.assign(window, { __store: s, __acciones: acciones });
      previo?.detener();
      guardado.current = iniciarGuardado(s, nombre, version, {
        onEstado: setEstado,
        onConflicto: (enDisco) => setConflicto({ legible: enDisco !== null }),
      });
      setError(""); setAviso(""); setConflicto(null);
      setEstado({ tipo: "ok", hora: new Date() });
      setStore(s);
      setIrA(id);
      setActual(nombre);
      recordarArchivo(nombre);
    } catch (e) {
      if (mia === generacion.current) setError(e instanceof Error && e.message ? e.message : "No se pudo abrir el archivo.");
    }
  }, []);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      const lista = (await (await fetch("/api/archivos")).json()) as InfoArchivo[];
      if (cancelado) return;
      setArchivos(lista);
      const legibles = lista.filter((a) => !a.error);
      const recordado = archivoRecordado();
      const nombre = legibles.find((a) => a.nombre === recordado)?.nombre ?? legibles[0]?.nombre;
      if (!nombre) { setError("No hay archivos de datos legibles."); return; }
      await abrir(nombre);
    })().catch(() => setError("No se pudo leer la lista de archivos."));
    return () => { cancelado = true; };
  }, [abrir]);

  useEffect(() => {
    // returnValue = "": algunos navegadores todavía lo exigen además de preventDefault() para mostrar el aviso.
    const aviso = (e: BeforeUnloadEvent) => { if (guardado.current?.hayPendientes()) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, []);

  const elegir = (nombre: string) => { if (nombre !== actual) void abrir(nombre); };

  // Crea el archivo en datos/, refresca el selector y lo abre. Devuelve el mensaje de error o null.
  const crearArchivo = async (nombre: string, db: DB): Promise<string | null> => {
    try {
      const r = await fetch("/api/archivos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nombre, db }) });
      if (!r.ok) return ((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "No se pudo crear el archivo.";
      setArchivos((await (await fetch("/api/archivos")).json()) as InfoArchivo[]);
      await abrir(nombre);
      return null;
    } catch {
      return "No se pudo crear el archivo.";
    }
  };

  const selector = archivos && <SelectorArchivo archivos={archivos} actual={actual} deshabilitado={!store} alElegir={elegir} />;
  const avisos = <>
    {aviso && <p className="err-tx" role="status">{aviso}</p>}
    {error && <p className="err-tx" role="alert">{error}</p>}
  </>;

  return (
    <>
      {store
        ? <Pantalla key={actual} store={store} archivo={selector} banner={avisos} alCrearArchivo={crearArchivo}
            errorGuardado={estado.tipo === "err" ? estado : null}
            archivos={legibles} irA={irA} alAbrirEn={(nombre, id) => void abrir(nombre, id)}
            estado={<Estado estado={estado} archivo={actual} alReintentar={() => guardado.current?.reintentar()} />} />
        : <div className="app"><Cabecera archivo={selector} />{avisos}</div>}
      {conflicto && <DialogoConflicto archivo={actual} legible={conflicto.legible}
        alResolver={(mio) => { setConflicto(null); guardado.current?.resolverConflicto(mio); }} />}
    </>
  );
}
