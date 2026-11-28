"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { cargarPrefs, guardarPrefs } from "@/lib/cliente/prefs";
import { atajoGlobal, enCampo } from "@/lib/cliente/teclado";
import { accAnadir, accBorrar, accColeccion, accEditar, accMover, accSumarAvance, type Accion } from "@/lib/estado/acciones";
import { useStore, type Store } from "@/lib/estado/store";
import { migrar, nuevoDB } from "@/lib/modelo/migrar";
import type { Coleccion, DB, Elemento } from "@/lib/modelo/tipos";
import { autor, grupoDe, listaDe, pestanaInicial, titulo } from "@/lib/vista/comun";
import { visibles } from "@/lib/vista/visibles";
import { Ayuda } from "./Ayuda";
import { BarraSeleccion } from "./BarraSeleccion";
import { Cabecera } from "./Cabecera";
import { Decidir, puedeDecidir } from "./Decidir";
import { DialogoColeccion } from "./DialogoColeccion";
import { DialogoElemento, type Borrador } from "./DialogoElemento";
import { DialogoPegar } from "./DialogoPegar";
import { Estadisticas } from "./Estadisticas";
import { Filtros } from "./Filtros";
import { Lista, PASO, type AccionesLista } from "./Lista";
import { Luna } from "./Luna";
import { Menu, type OpcionMenu } from "./Menu";
import { OtrasListas } from "./OtrasListas";
import { PestanasColeccion } from "./PestanasColeccion";
import { PestanasLista } from "./PestanasLista";
import { Registro } from "./Registro";
import { Toast, type MensajeToast } from "./Toast";

const ancho = () => innerWidth >= 800;
const SIN_FILAS = { filas: [], grupos: [] };

type Dialogo = null | { t: "el"; id: number | null } | { t: "pegar" } | { t: "col"; id: string | null } | { t: "menu" } | { t: "reg" } | { t: "ayuda" } | { t: "stats" }
  | { t: "dec"; lista: string; ids: number[] };
const conJson = (s: string) => (s.endsWith(".json") ? s : s + ".json");

/** Pantalla principal (mostrarApp + render del HTML v1). El estado de la vista vive aquí; los datos, en el store. */
export function Pantalla({ store, archivo, estado, banner, errorGuardado, alCrearArchivo, archivos: legibles, irA, alAbrirEn }: {
  store: Store; archivo: ReactNode; estado: ReactNode; banner?: ReactNode;
  /** Último error de guardado (objeto nuevo en cada fallo): se avisa con el toast. */
  errorGuardado?: { mensaje: string } | null;
  /** Crea `nombre` en datos/ con `db` y lo abre; devuelve el error o null. */
  alCrearArchivo(nombre: string, db: DB): Promise<string | null>;
  /** Archivos legibles de datos/, para buscar en ellos. */
  archivos: string[];
  /** Elemento al que saltar al montar. */
  irA: number | null;
  alAbrirEn(archivo: string, id: number): void;
}) {
  const db = useStore((s) => s.db, store);
  const nombreArchivo = useStore((s) => s.archivo, store);
  const llegada = useStore((s) => s.llegada, store);
  const etqDeshacer = useStore((s) => s.etiquetaDeshacer, store);
  const etqRehacer = useStore((s) => s.etiquetaRehacer, store);

  const [prefs] = useState(cargarPrefs);
  const [colId, setColId] = useState(prefs.col);
  const [tabs, setTabs] = useState(prefs.tabs);
  const [qTexto, setQTexto] = useState("");
  const [q, setQ] = useState("");
  const [grupo, setGrupo] = useState("");
  const [agrupar, setAgrupar] = useState(prefs.agrupar);
  const [orden, setOrden] = useState(prefs.orden);
  const [filtros, setFiltros] = useState(() => (prefs.filtros == null || !ancho() ? ancho() : prefs.filtros));
  const [limite, setLimite] = useState(PASO);
  const [sel, setSel] = useState<Set<number>>(() => new Set());
  const [toast, setToast] = useState<MensajeToast>({ tx: "", deshacer: false, n: 0, on: false });
  const ancla = useRef<number | null>(null);
  const arrastrando = useRef<number[] | null>(null);
  const refQ = useRef<HTMLInputElement>(null);
  const tQ = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const filtrosGuardados = useRef(prefs.filtros);
  const [dlg, setDlg] = useState<Dialogo>(null);
  const borrador = useRef<Borrador | null>(null);
  const refImport = useRef<HTMLInputElement>(null);

  const col = db.colecciones.find((c) => c.id === colId) || db.colecciones[0] || null;
  const tab = col ? (listaDe(col, tabs[col.id]) ? tabs[col.id] : pestanaInicial(col)) : undefined;
  // La pestaña elegida al entrar queda fija: vaciarla al mover elementos no debe saltar a otra
  if (col && tab && tabs[col.id] !== tab) setTabs({ ...tabs, [col.id]: tab });
  const l = col && tab ? listaDe(col, tab) : undefined;

  // Cuentas por lista y grupos de la lista actual
  const cuentas = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of col?.elementos ?? []) m.set(e.lista, (m.get(e.lista) || 0) + 1);
    return m;
  }, [col]);
  const gruposLista = useMemo(() => {
    const gc = new Map<string, number>();
    if (col?.agrupar) for (const e of col.elementos) if (e.lista === tab) { const g = grupoDe(col, e); gc.set(g, (gc.get(g) || 0) + 1); }
    return gc;
  }, [col, tab]);
  const grupoEf = gruposLista.has(grupo) ? grupo : "";
  const { filas, grupos } = useMemo(
    () => (col && l ? visibles(col, l, { q, grupo: grupoEf, agrupar, orden }, llegada) : SIN_FILAS),
    [col, l, q, grupoEf, agrupar, orden, llegada],
  );

  useEffect(() => {
    if (!col) return;
    if (filtros !== filtrosGuardados.current && ancho()) filtrosGuardados.current = filtros;
    guardarPrefs({ col: col.id, agrupar, orden, tabs: tab ? { ...tabs, [col.id]: tab } : tabs, filtros: filtrosGuardados.current });
  }, [col, tab, tabs, agrupar, orden, filtros]);
  useEffect(() => { document.title = col ? col.nombre + " · Crate Digger" : "Crate Digger"; }, [col]);

  // --- cambios con aviso y deshacer ---
  const avisar = (tx: string, deshacer: boolean) => setToast((t) => ({ tx, deshacer, n: t.n + 1, on: true }));
  useEffect(() => {
    if (errorGuardado) setToast((t) => ({ tx: "No se pudo guardar: " + errorGuardado.mensaje, deshacer: false, n: t.n + 1, on: true, largo: true }));
  }, [errorGuardado]);
  // Quita de la selección lo que ya no está en la lista (despuesDeCambio)
  const podarSel = () => {
    const { ix } = store.get();
    setSel((s) => { const n = new Set([...s].filter((id) => ix.get(id)?.e.lista === tab)); return n.size === s.size ? s : n; });
  };
  // flushSync: al volver, el DOM ya está pintado (para mover el foco y medir)
  const hacer = (a: Accion, tx: string) => flushSync(() => { store.hacer(a); podarSel(); avisar(tx, true); });
  const deshacer = () => flushSync(() => {
    const e = store.deshacer();
    if (e == null) avisar("No hay nada que deshacer", false); else { podarSel(); avisar("Deshecho: " + e, false); }
  });
  const rehacer = () => flushSync(() => {
    const e = store.rehacer();
    if (e == null) avisar("No hay nada que rehacer", false); else { podarSel(); avisar("Rehecho: " + e, false); }
  });
  const mover = (ids: number[], destino: string): boolean => {
    const { db, ix } = store.get();
    const saltados = ids.filter((id) => ix.get(id)?.e.base).length;
    const a = accMover(db, ids, destino);
    if (!a) { if (saltados) avisar("Los originales de la lista base no se mueven", false); return false; }
    hacer(a, a.etiqueta + (saltados ? " (" + saltados + " originales no se movieron)" : ""));
    return true;
  };
  const moverSeleccion = (destino: string) => { const ids = [...sel]; setSel(new Set()); mover(ids, destino); };
  const borrar = (ids: number[]) => {
    const a = accBorrar(store.get().db, ids); if (!a) return;
    setSel(new Set()); hacer(a, a.etiqueta!);
  };

  // --- navegación ---
  const irATab = (id: string) => {
    if (!col || id === tab) return;
    setTabs((t) => ({ ...t, [col.id]: id })); setSel(new Set()); setGrupo(""); setLimite(PASO); ancla.current = null;
    scrollTo({ top: 0 });
  };
  const elegirCol = (id: string) => {
    clearTimeout(tQ.current);
    setColId(id); setSel(new Set()); setGrupo(""); setQ(""); setQTexto(""); setLimite(PASO); ancla.current = null;
  };
  const buscar = (v: string) => {
    setQTexto(v); clearTimeout(tQ.current);
    tQ.current = setTimeout(() => { setQ(v); setLimite(PASO); setSel(new Set()); }, 120);
  };
  const limpiarBusqueda = () => { clearTimeout(tQ.current); setQTexto(""); setQ(""); };
  useEffect(() => () => clearTimeout(tQ.current), []);

  // --- diálogos ---
  const decidible = !!(col && l && puedeDecidir(col, l, filas));
  // Decidir recorre lo que se ve ahora (búsqueda y filtro incluidos), sin los originales
  const abrirDecidir = () => { if (decidible && l) setDlg({ t: "dec", lista: l.id, ids: filas.filter((e) => !e.base).map((e) => e.id) }); };
  const abrirEl = (id: number | null) => setDlg(col ? { t: "el", id } : { t: "col", id: null });
  const abrirPegar = () => { if (col) setDlg({ t: "pegar" }); };
  const flash = (id: number, foco: boolean) => {
    const r = document.querySelector<HTMLElement>(`#list .row[data-id="${id}"]`); if (!r) return;
    r.scrollIntoView({ block: "center" }); r.classList.add("flash");
    if (foco) r.focus({ preventScroll: true });
  };
  // Ir al elemento (desde «Ver» en un posible repetido): su colección y su lista, sin filtros
  const verElemento = (id: number) => {
    const x = store.get().ix.get(id); if (!x) return;
    const lx = listaDe(x.c, x.e.lista);
    const i = lx ? visibles(x.c, lx, { q: "", grupo: "", agrupar, orden }, llegada).filas.findIndex((e) => e.id === id) : -1;
    clearTimeout(tQ.current);
    flushSync(() => {
      setColId(x.c.id); setTabs((t) => ({ ...t, [x.c.id]: x.e.lista })); setQ(""); setQTexto(""); setGrupo(""); setSel(new Set());
      setLimite(i >= PASO ? i + PASO : PASO); ancla.current = null;
    });
    flash(id, true);
  };
  // Al llegar desde un resultado de otro archivo (un id que ya no existe no hace nada)
  useEffect(() => {
    if (irA == null) return;
    const f = requestAnimationFrame(() => verElemento(irA));
    return () => cancelAnimationFrame(f);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al montar
  }, []);
  const colAqui = col?.id ?? "", listaAqui = l?.id ?? "";
  const aqui = useMemo(() => ({ archivo: nombreArchivo, col: colAqui, lista: listaAqui }), [nombreArchivo, colAqui, listaAqui]);
  const copiarLista = async () => {
    if (!col || !l) return;
    const lineas: string[] = []; let g0: string | null = null;
    for (const e of filas) {
      if (agrupar && col.agrupar) { const g = grupoDe(col, e); if (g !== g0) { if (g0 !== null) lineas.push(""); lineas.push(g); g0 = g; } }
      lineas.push("- " + titulo(col, e) + (autor(col, e) ? ": " + autor(col, e) : ""));
    }
    const tx = lineas.join("\n");
    try { await navigator.clipboard.writeText(tx); avisar("Copiada «" + l.nombre + "» (" + filas.length + ")", false); }
    catch { prompt("Copia esto:", tx); }
  };
  const exportar = () => {
    const d = new Date(), f = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(store.get().db, null, 2)], { type: "application/json" }));
    a.download = "crate-digger-" + f + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    avisar("Exportado " + a.download, false);
  };
  // «Importar» y «Crear archivo nuevo» crean un archivo en datos/ (en el HTML v1 reemplazaban lo abierto)
  const crearArchivo = async (sugerido: string, nuevo: DB) => {
    const n = prompt("Nombre del archivo nuevo en datos/:", sugerido);
    if (n == null || !n.trim()) return;
    const error = await alCrearArchivo(conJson(n.trim()), nuevo);
    if (error) alert(error);
  };
  const importar = async (archivo: File) => {
    let nuevo: DB;
    try { nuevo = migrar(JSON.parse(await archivo.text())); }
    catch (err) { alert(err instanceof SyntaxError ? "«" + archivo.name + "» no es un JSON válido." : err instanceof Error ? err.message : String(err)); return; }
    await crearArchivo(archivo.name, nuevo);
  };
  const elegirMenu = (o: OpcionMenu) => {
    if (o === "nuevoArchivo") void crearArchivo("crate-digger.json", nuevoDB());
    else if (o === "importar") { if (refImport.current) { refImport.current.value = ""; refImport.current.click(); } }
    else if (o === "exportar") exportar();
    else if (o === "pegar") abrirPegar();
    else if (o === "copiar") void copiarLista();
    else if (o === "registro") { if (col) setDlg({ t: "reg" }); }
    else if (o === "stats") { if (col) setDlg({ t: "stats" }); }
    else if (o === "editarCol") { if (col) setDlg({ t: "col", id: col.id }); }
    else if (o === "nuevaCol") setDlg({ t: "col", id: null });
    else if (o === "atajos") setDlg({ t: "ayuda" });
  };
  const cerrarDlg = () => setDlg(null);

  const acciones: AccionesLista = {
    editar: (id) => abrirEl(id),
    anadir: () => abrirEl(null),
    pegar: abrirPegar,
    mover: (ids, destino) => { setSel((s) => { if (!ids.some((id) => s.has(id))) return s; const n = new Set(s); ids.forEach((id) => n.delete(id)); return n; }); return mover(ids, destino); },
    sumar: (id) => { const a = accSumarAvance(store.get().db, id); if (a) hacer(a, a.etiqueta!); },
    borrar,
    seleccionar: (id, rango) => {
      const a0 = ancla.current;
      const ids = filas.slice(0, limite).map((e) => e.id);
      setSel((s) => {
        const n = new Set(s);
        if (rango && a0 != null) {
          const i0 = ids.indexOf(a0), i1 = ids.indexOf(id);
          if (i0 >= 0 && i1 >= 0) for (let i = Math.min(i0, i1); i <= Math.max(i0, i1); i++) n.add(ids[i]);
        } else if (n.has(id)) n.delete(id); else n.add(id);
        return n;
      });
      if (!rango || a0 == null) ancla.current = id;
    },
    seleccionarVisibles: () => {
      const n = new Set(sel); for (const e of filas) n.add(e.id);
      setSel(n); avisar(n.size + " seleccionados", false);
    },
    mas: () => flushSync(() => setLimite((x) => x + PASO)),
  };

  // --- atajos globales ---
  const teclaGlobal = (ev: KeyboardEvent) => {
    if (document.querySelector("dialog[open]")) return;
    const a = atajoGlobal(ev, enCampo(ev.target)); if (!a) return;
    if (a.t === "deshacer") { ev.preventDefault(); deshacer(); }
    else if (a.t === "rehacer") { ev.preventDefault(); rehacer(); }
    else if (a.t === "buscar") { ev.preventDefault(); scrollTo({ top: 0 }); refQ.current?.focus(); refQ.current?.select(); }
    else if (a.t === "esc") { if (sel.size) setSel(new Set()); }
    else if (a.t === "lista") { const x = col?.listas[a.n - 1]; if (x) irATab(x.id); }
    else if (a.t === "anadir") { ev.preventDefault(); abrirEl(null); }
    else if (a.t === "ayuda") { ev.preventDefault(); setDlg({ t: "ayuda" }); }
    else if (a.t === "decidir") { if (decidible) { ev.preventDefault(); abrirDecidir(); } }
  };
  const refTecla = useRef(teclaGlobal);
  useEffect(() => { refTecla.current = teclaGlobal; });
  useEffect(() => {
    const f = (ev: KeyboardEvent) => refTecla.current(ev);
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, []);

  const alternarFiltros = () => {
    const v = !filtros; setFiltros(v);
    if (v && !ancho()) requestAnimationFrame(() => document.getElementById("filtros")?.scrollIntoView({ block: "nearest" }));
  };

  return (
    <>
      <div className="app">
        <Cabecera archivo={archivo} estado={estado}
          coleccion={<PestanasColeccion colecciones={db.colecciones} actual={col?.id ?? ""} alElegir={elegirCol} alNueva={() => setDlg({ t: "col", id: null })} />}
          deshacer={{ etiqueta: etqDeshacer, alPulsar: deshacer }} rehacer={{ etiqueta: etqRehacer, alPulsar: rehacer }}
          alAnadir={() => abrirEl(null)} alMenu={() => setDlg({ t: "menu" })} />
        {banner}
        {col && l ? (
          <>
            <PestanasLista col={col} tab={l.id} cuentas={cuentas} alIr={irATab} q={qTexto} alBuscar={buscar} alLimpiarBusqueda={limpiarBusqueda}
              refBusqueda={refQ} alBajar={() => { const r = document.querySelector<HTMLElement>("#list .row"); r?.focus(); return !!r; }}
              filtros={filtros} nFiltros={grupoEf ? 1 : 0} alAlternarFiltros={alternarFiltros} arrastrando={arrastrando}
              alSoltar={(ids, lista) => { setSel(new Set()); mover(ids, lista); }} />
            <Filtros col={col} abierto={filtros} grupos={[...gruposLista.entries()].sort((a, b) => b[1] - a[1])} grupo={grupoEf}
              alGrupo={(g) => { setGrupo(g); setLimite(PASO); setSel(new Set()); }}
              agrupar={agrupar} alAgrupar={setAgrupar} orden={orden} alOrden={setOrden} />
            <Lista col={col} l={l} filas={filas} grupos={grupos} agrupar={agrupar && !!col.agrupar} sel={sel} llegada={llegada}
              limite={limite} filtrando={!!(q || grupoEf)} acciones={acciones} arrastrando={arrastrando}
              decidir={decidible ? abrirDecidir : undefined} />
            <OtrasListas q={q} db={db} aqui={aqui} archivos={legibles}
              alIr={(h) => { if (h.archivo === nombreArchivo) verElemento(h.id); else alAbrirEn(h.archivo, h.id); }} />
          </>
        ) : (
          <main id="main"><div id="list"><div className="empty"><Luna /><p>Aún no hay colecciones.</p>
            <button type="button" className="primary" onClick={() => setDlg({ t: "col", id: null })}>Crear colección</button></div></div></main>
        )}
        <footer><svg viewBox="0 0 200 140" role="img" aria-label="ZM"><line x1="28" y1="34" x2="172" y2="34" stroke="#B8924A" strokeWidth="2" /><text x="100" y="96" textAnchor="middle" fontFamily="'Cormorant Garamond', Georgia, serif" fontStyle="italic" fontWeight="500" fontSize="64" fill="#EDE6D3">ZM</text><line x1="28" y1="110" x2="172" y2="110" stroke="#B8924A" strokeWidth="0.8" /></svg></footer>
      </div>
      {col && l && <BarraSeleccion col={col} l={l} n={sel.size} alMover={moverSeleccion}
        alBorrar={() => { const ids = [...sel]; if (confirm("¿Borrar " + ids.length + (ids.length === 1 ? " elemento?" : " elementos?") + " Se puede deshacer con Ctrl+Z.")) borrar(ids); }}
        alQuitar={() => setSel(new Set())} />}
      <Toast msg={toast} alDeshacer={deshacer} alOcultar={() => setToast((t) => ({ ...t, on: false }))} />
      <input id="fileImport" ref={refImport} type="file" accept=".json,application/json" hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void importar(f); }} />
      {dlg?.t === "el" && col && tab && (
        <DialogoElemento key={"el" + (dlg.id ?? "nuevo")} col={col} id={dlg.id} elemento={dlg.id != null ? store.get().ix.get(dlg.id)?.e : undefined}
          tab={tab} registro={db.registro} borrador={borrador.current}
          alGuardarNuevo={(d) => {
            borrador.current = null;
            const a = accAnadir(store.get().db, col.id, [d], "Añadido «" + String(d.v?.[col.campos[0].k] ?? "") + "»");
            hacer(a, a.etiqueta!);
            if (d.lista === tab) flash(a.els![0].id, false);
          }}
          alEditar={(antes: Elemento, despues: Elemento) => { const a = accEditar(store.get().db, col.id, antes, despues); hacer(a, a.etiqueta!); }}
          alBorrar={(id) => borrar([id])}
          alCerrar={({ borrador: b, ver }) => { if (b !== undefined) borrador.current = b; cerrarDlg(); if (ver != null) verElemento(ver); }} />
      )}
      {dlg?.t === "pegar" && col && tab && (
        <DialogoPegar col={col} tab={tab} alCerrar={cerrarDlg}
          alAnadir={(lista, nuevos) => {
            const a = accAnadir(store.get().db, col.id, nuevos, "Añadidos " + nuevos.length + " a " + listaDe(col, lista)!.nombre);
            hacer(a, a.etiqueta!);
            if (lista !== tab) irATab(lista);
          }} />
      )}
      {dlg?.t === "col" && (
        <DialogoColeccion key={"col" + (dlg.id ?? "nueva")} col={dlg.id ? db.colecciones.find((c) => c.id === dlg.id) ?? null : null} ids={db.colecciones.map((c) => c.id)}
          alCerrar={cerrarDlg}
          alCrear={(nueva: Coleccion) => {
            hacer(accColeccion(store.get().db, null, nueva, "Creada la colección «" + nueva.nombre + "»"), "Colección «" + nueva.nombre + "» creada");
            elegirCol(nueva.id);
          }}
          alGuardar={(antes, despues) => hacer(accColeccion(store.get().db, antes, despues, "Editada la colección «" + despues.nombre + "»"), "Colección guardada")}
          alBorrar={(c) => {
            hacer(accColeccion(store.get().db, c, null, "Borrada la colección «" + c.nombre + "»"), "Colección «" + c.nombre + "» borrada");
            elegirCol("");
          }} />
      )}
      {dlg?.t === "menu" && <Menu archivo={nombreArchivo} hayColeccion={!!col} alCerrar={cerrarDlg} alElegir={elegirMenu} />}
      {dlg?.t === "reg" && col && <Registro col={col} registro={db.registro} alCerrar={cerrarDlg} />}
      {dlg?.t === "ayuda" && <Ayuda alCerrar={cerrarDlg} />}
      {dlg?.t === "stats" && col && <Estadisticas col={col} registro={db.registro} alCerrar={cerrarDlg} />}
      {dlg?.t === "dec" && col && listaDe(col, dlg.lista) && (
        <Decidir store={store} col={col} l={listaDe(col, dlg.lista)!} ids={dlg.ids} mover={mover} deshacer={deshacer} alCerrar={cerrarDlg} />
      )}
    </>
  );
}
