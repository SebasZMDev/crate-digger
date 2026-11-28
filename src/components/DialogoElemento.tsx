"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { campoTotal } from "@/lib/modelo/plantillas";
import type { Coleccion, Elemento, Registro } from "@/lib/modelo/tipos";
import { enlacesBuscar } from "@/lib/vista/buscar";
import { autor, fHora, listaDe, titulo } from "@/lib/vista/comun";
import { buscarRepetidos } from "@/lib/vista/repetidos";
import { useDialogo } from "./useDialogo";

/** Lo que se escribió al añadir y no se guardó (por colección). */
export interface Borrador { c: string; e: Partial<Elemento> }

interface Form { v: Record<string, string>; lista: string; fecha: string; avance: string; valor: number; nota: string; fuente: string; aviso: string }

const aForm = (col: Coleccion, e: Partial<Elemento>): Form => ({
  v: Object.fromEntries(col.campos.map((f) => [f.k, String(e.v?.[f.k] ?? "")])),
  lista: e.lista ?? "", fecha: e.fecha || "", avance: e.avance != null ? String(e.avance) : "", valor: e.valor || 0,
  nota: e.nota || "", fuente: e.fuente || "", aviso: e.aviso || "",
});

/** leerFormEl del HTML v1: solo lleva los campos opcionales que tienen algo. */
function leerForm(col: Coleccion, f: Form): Partial<Elemento> & { lista: string; v: Elemento["v"] } {
  const v: Elemento["v"] = {};
  for (const c of col.campos) { const x = (f.v[c.k] ?? "").trim(); v[c.k] = c.tipo === "numero" ? (x === "" ? "" : Number(x)) : x; }
  const out: Partial<Elemento> & { lista: string; v: Elemento["v"] } = { lista: f.lista, v };
  if (f.valor) out.valor = f.valor;
  if (f.fecha) out.fecha = f.fecha;
  if (campoTotal(col) && f.avance !== "") out.avance = Math.max(0, Math.round(Number(f.avance)) || 0);
  for (const k of ["nota", "fuente", "aviso"] as const) { const x = f[k].trim(); if (x) out[k] = x; }
  return out;
}

const queHizo = (col: Coleccion, r: Registro) => {
  const nom = (x?: string) => (x && listaDe(col, x)?.nombre) || x || "—";
  return r.tipo === "mover" ? nom(r.de) + " → " + nom(r.a) : r.tipo === "alta" ? "añadido a " + nom(r.a) : r.tipo;
};

/** #dlgEl: añadir (id = null) o editar un elemento. */
export function DialogoElemento({ col, id, elemento, tab, registro, borrador, alGuardarNuevo, alEditar, alBorrar, alCerrar }: {
  col: Coleccion;
  id: number | null;
  /** El elemento que se edita (si id != null). */
  elemento?: Elemento;
  tab: string;
  registro: Registro[];
  borrador: Borrador | null;
  alGuardarNuevo(d: Partial<Elemento>): void;
  alEditar(antes: Elemento, despues: Elemento): void;
  alBorrar(id: number): void;
  /** `borrador`: lo que queda a medias (o null); `ver`: id del repetido que se quiere ver. */
  alCerrar(r: { borrador: Borrador | null | undefined; ver?: number }): void;
}) {
  // «Editar» se decide por el id al abrir (como v1): si el elemento se borra, el cierre no lo guarda como borrador
  const [esEdicion] = useState(id != null);
  const [fijo] = useState(elemento ?? null);
  const editando = esEdicion ? (elemento ?? fijo) : null;
  // se fija al abrir: lo que llegue después del store no pisa lo que se está escribiendo
  const [inicial] = useState<Partial<Elemento>>(() => editando ?? (borrador && borrador.c === col.id ? borrador.e : { lista: tab, v: {} }));
  const [f, setF] = useState<Form>(() => aForm(col, inicial));
  const [err, setErr] = useState("");
  const fRef = useRef(f); fRef.current = f;
  const ok = useRef(false), ver = useRef<number | undefined>(undefined);

  const ref = useDialogo((rv) => {
    // El borrador solo se guarda si se cerró sin guardar (si no, el siguiente «Añadir» saldría relleno)
    let b: Borrador | null | undefined = undefined;
    if (!esEdicion && rv !== "ok" && !ok.current) {
      const d = leerForm(col, fRef.current);
      if (Object.values(d.v).some((x) => x !== "")) b = { c: col.id, e: d };
    } else if (!esEdicion) b = null;
    alCerrar({ borrador: b, ver: ver.current });
  });
  const k0 = col.campos[0].k, k1 = col.campos[1]?.k;
  useEffect(() => { document.getElementById("f-" + k0)?.focus(); }, [k0]);

  // Repetidos y «Buscar en…» con una pausa breve al escribir (pintarDups)
  const [tq, setTq] = useState({ t: f.v[k0] ?? "", a: k1 ? f.v[k1] ?? "" : "" });
  useEffect(() => {
    const t = setTimeout(() => setTq({ t: f.v[k0] ?? "", a: k1 ? f.v[k1] ?? "" : "" }), 150);
    return () => clearTimeout(t);
  }, [f.v, k0, k1]);
  const bx = enlacesBuscar(col, tq.t, tq.a);
  const ds = useMemo(() => buscarRepetidos(col, tq.t, tq.a, id), [col, tq, id]);

  const grupos = useMemo(() => [...new Set(col.elementos.map((x) => x.v[col.agrupar]).filter(Boolean).map(String))].sort(), [col]);
  const ct = campoTotal(col, inicial as Elemento);
  const hist = editando ? registro.filter((r) => r.id === editando.id && r.c === col.id) : [];
  const poner = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const cerrar = (rv?: string) => ref.current?.close(rv);

  const guardar = (ev: React.FormEvent) => {
    ev.preventDefault();
    const d = leerForm(col, f);
    if (!d.v[k0]) { setErr("Falta el " + col.campos[0].nombre.toLowerCase() + "."); return; }
    if (!editando) {
      const iguales = buscarRepetidos(col, String(d.v[k0]), k1 ? String(d.v[k1]) : "", null).filter((x) => x.nivel === "igual");
      if (iguales.length && !confirm("Ya tienes «" + titulo(col, iguales[0].e) + "» en " + listaDe(col, iguales[0].e.lista)!.nombre + ". ¿Añadirlo igual?")) return;
      ok.current = true;
      cerrar("ok");
      alGuardarNuevo(d);
    } else {
      const antes = editando;
      const despues = { id: antes.id, ...d } as Elemento;
      for (const k of ["base", "alta"] as const) if (antes[k]) (despues as unknown as Record<string, unknown>)[k] = antes[k];
      if (antes.base) despues.lista = antes.lista;
      cerrar();
      if (JSON.stringify(antes) !== JSON.stringify(despues)) alEditar(antes, despues);
    }
  };

  return (
    <dialog id="dlgEl" ref={ref} aria-labelledby="dlgElT">
      <form method="dialog" id="formEl" onSubmit={guardar}>
        <div className="dh"><h2 id="dlgElT">{(editando ? "Editar " : "Añadir ") + col.singular}</h2><button type="button" className="quiet" aria-label="Cerrar" onClick={() => cerrar()}>Cerrar</button></div>
        <div className="db">
          <div id="elCampos" className="grid2">
            {col.campos.map((c, i) => (
              <div key={c.k} style={i === 0 ? { gridColumn: "1/-1" } : undefined}>
                <label htmlFor={"f-" + c.k}>{c.nombre}</label>
                <input id={"f-" + c.k} data-k={c.k} type={c.tipo === "numero" ? "number" : "text"} inputMode={c.tipo === "numero" ? "numeric" : undefined}
                  value={f.v[c.k] ?? ""} onChange={(e) => { const x = e.target.value; setF((p) => ({ ...p, v: { ...p.v, [c.k]: x } })); }}
                  list={c.k === col.agrupar ? "dlGrupos" : undefined} autoComplete="off" required={i === 0} />
              </div>
            ))}
          </div>
          <datalist id="dlGrupos">{grupos.map((g) => <option key={g} value={g} />)}</datalist>
          <p id="elBuscar" className="buscar" hidden={!bx.length}>
            {bx.length ? "Buscar en" : null}
            {bx.map((s) => <a key={s.nombre} href={s.url} target="_blank" rel="noopener noreferrer">{s.nombre}<span className="sr"> (abre otra pestaña)</span></a>)}
          </p>
          <div id="elDups" className="dups" hidden={!ds.length}>
            {ds.length > 0 && <>
              <h3>Posible repetido</h3>
              <ul>{ds.map(({ e, nivel }) => (
                <li key={e.id}>
                  <span>{nivel === "igual" ? "Igual: " : "Parecido: "}<b>{titulo(col, e)}</b>{autor(col, e) ? " — " + autor(col, e) : ""}{" "}
                    <span className="mono" style={{ color: "var(--muted)", fontSize: 12 }}>({listaDe(col, e.lista)?.nombre})</span></span>
                  <button type="button" onClick={() => { ver.current = e.id; cerrar(); }}>Ver</button>
                </li>
              ))}</ul>
            </>}
          </div>
          <div className="grid2">
            <div><label htmlFor="elLista">Lista</label>
              <select id="elLista" value={f.lista} disabled={!!inicial.base} onChange={(e) => poner({ lista: e.target.value })}>
                {col.listas.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
              </select></div>
            <div><label htmlFor="elFecha" id="elFechaL">{col.textoFecha || "Fecha"}</label><input id="elFecha" type="date" value={f.fecha} onChange={(e) => poner({ fecha: e.target.value })} /></div>
          </div>
          <div id="elAvanceW" hidden={!ct}>
            <label htmlFor="elAvance" id="elAvanceL">{ct ? "Avance (" + ct.nombre.toLowerCase() + " hasta ahora)" : "Avance"}</label>
            <input id="elAvance" type="number" min="0" inputMode="numeric" autoComplete="off" value={f.avance} onChange={(e) => poner({ avance: e.target.value })} />
          </div>
          <div><span className="sr" id="valL">Valoración</span><label aria-hidden="true">Valoración</label>
            <div className="stars" id="elValor" role="radiogroup" aria-labelledby="valL">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <label key={n}><input type="radio" name="valor" value={n} checked={f.valor === n} onChange={() => poner({ valor: n })} />
                  {n ? "★".repeat(n) : "Sin valorar"}<span className="sr">{n ? n + " de 5" : ""}</span></label>
              ))}
            </div></div>
          <div><label htmlFor="elNota">Nota corta</label><input id="elNota" maxLength={200} placeholder="Ej.: la de El resplandor" value={f.nota} onChange={(e) => poner({ nota: e.target.value })} /></div>
          <div className="grid2">
            <div><label htmlFor="elFuente">Dónde lo recomendaron</label><input id="elFuente" maxLength={80} placeholder="Ej.: Fallout" value={f.fuente} onChange={(e) => poner({ fuente: e.target.value })} /></div>
            <div><label htmlFor="elAviso">Aviso de posible repetido</label><input id="elAviso" maxLength={200} placeholder="Ej.: Stardust — The Six Swingers" value={f.aviso} onChange={(e) => poner({ aviso: e.target.value })} /></div>
          </div>
          <p id="elErr" className="err-tx" hidden={!err}>{err}</p>
          <div id="elHistW" hidden={!hist.length && !editando?.alta}><label>Historial</label>
            <ul className="hist" id="elHist">{hist.slice().reverse().map((r, i) => <li key={i}>{fHora(r.t)} · {queHizo(col, r)}</li>)}</ul></div>
        </div>
        <div className="df">
          <button type="button" id="elBorrar" className="danger left" hidden={!editando}
            onClick={() => { if (!editando) return; if (editando.base && !confirm("Es un original de la lista base. ¿Borrarlo igual?")) return; cerrar(); alBorrar(editando.id); }}>Borrar</button>
          <button type="button" onClick={() => cerrar()}>Cancelar</button>
          <button type="submit" className="primary" id="elGuardar" value="ok">Guardar</button>
        </div>
      </form>
    </dialog>
  );
}
