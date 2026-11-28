"use client";
import { useEffect, useMemo, useState } from "react";
import type { Coleccion, Elemento } from "@/lib/modelo/tipos";
import { autor, listaDe, titulo } from "@/lib/vista/comun";
import { itemsPegado } from "@/lib/vista/pegado";
import { useDialogo } from "./useDialogo";

/** #dlgPegar: pegar una lista (una por línea), con vista previa y repetidos marcados. */
export function DialogoPegar({ col, tab, alAnadir, alCerrar }: {
  col: Coleccion;
  tab: string;
  alAnadir(lista: string, nuevos: Partial<Elemento>[]): void;
  alCerrar(): void;
}) {
  const ref = useDialogo(() => alCerrar());
  const [tx, setTx] = useState("");
  const [lista, setLista] = useState(tab);
  const [gTodos, setGTodos] = useState("");
  const [omitir, setOmitir] = useState(true);
  useEffect(() => { document.getElementById("pegarTx")?.focus(); }, []);

  // vista previa con una pausa breve al escribir (como el HTML v1)
  const [txP, setTxP] = useState({ tx, gTodos });
  useEffect(() => { const t = setTimeout(() => setTxP({ tx, gTodos }), 150); return () => clearTimeout(t); }, [tx, gTodos]);
  const its = useMemo(() => itemsPegado(col, txP.tx, { omitir, gTodos: txP.gTodos }), [col, txP, omitir]);
  const validos = its.filter((p) => p.t && !p.saltar);

  const sec = col.campos[1] ? col.campos[1].nombre.toLowerCase() : "autor";
  const fg = col.campos.find((f) => f.k === col.agrupar);
  const ayuda = "Una por línea, con el formato «título: " + sec + "». Si pegas una lista copiada desde aquí (con guiones), las líneas sin guion se toman como " + (col.agrupar ? (fg || { nombre: "grupo" }).nombre.toLowerCase() : "grupo") + ".";
  const grupos = useMemo(() => [...new Set(col.elementos.map((x) => x.v[col.agrupar]).filter(Boolean).map(String))].sort(), [col]);

  const enviar = (ev: React.FormEvent) => {
    ev.preventDefault();
    // al enviar se usa el texto de ahora, no el de la vista previa con pausa
    const ok = itemsPegado(col, tx, { omitir, gTodos }).filter((p) => p.t && !p.saltar);
    if (!ok.length) return;
    const nuevos = ok.map((p) => {
      if (p.t === undefined) throw new Error();
      const v: Elemento["v"] = {}; for (const f of col.campos) v[f.k] = "";
      v[col.campos[0].k] = p.t;
      if (col.campos[1]) v[col.campos[1].k] = p.a;
      if (col.agrupar && p.g && Object.prototype.hasOwnProperty.call(v, col.agrupar)) v[col.agrupar] = p.g;
      const e: Partial<Elemento> = { lista, v };
      if (p.ds.length && !p.igual) e.aviso = titulo(col, p.ds[0].e) + (autor(col, p.ds[0].e) ? " — " + autor(col, p.ds[0].e) : "");
      return e;
    });
    ref.current?.close();
    alAnadir(lista, nuevos);
  };

  return (
    <dialog id="dlgPegar" ref={ref} aria-labelledby="dlgPegarT">
      <form method="dialog" id="formPegar" onSubmit={enviar}>
        <div className="dh"><h2 id="dlgPegarT">Pegar una lista</h2><button type="button" className="quiet" onClick={() => ref.current?.close()}>Cerrar</button></div>
        <div className="db">
          <p className="mono" style={{ margin: 0, color: "var(--muted)", fontSize: 12 }} id="pegarAyuda">{ayuda}</p>
          <div><label htmlFor="pegarTx">Texto</label><textarea id="pegarTx" spellCheck={false} value={tx} onChange={(e) => setTx(e.target.value)} /></div>
          <div className="grid2">
            <div><label htmlFor="pegarLista">Añadir a</label>
              <select id="pegarLista" value={lista} onChange={(e) => setLista(e.target.value)}>
                {col.listas.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
              </select></div>
            <div hidden={!fg}><label htmlFor="pegarGrupo" id="pegarGrupoL">{(fg ? fg.nombre : "Grupo") + " para todos"}</label>
              <input id="pegarGrupo" list="dlGrupos" placeholder="Opcional" value={gTodos} onChange={(e) => setGTodos(e.target.value)} /></div>
          </div>
          <datalist id="dlGrupos">{grupos.map((g) => <option key={g} value={g} />)}</datalist>
          <label style={{ display: "flex", gap: 8, alignItems: "center", textTransform: "none", letterSpacing: 0, fontSize: 13, color: "var(--text)" }}>
            <input type="checkbox" id="pegarOmitir" checked={omitir} onChange={(e) => setOmitir(e.target.checked)} /> Omitir los que ya tengo con el mismo título y autor</label>
          <div><label>Vista previa <span id="pegarN">{"(" + validos.length + " para añadir)"}</span></label>
            <ul className="prev" id="pegarPrev">
              {its.length ? its.map((p, i) => p.t === undefined ? <li key={i} className="g">{p.grupo}</li> : (
                <li key={i} className={p.ds.length ? "dup" : ""}>
                  {p.saltar ? <s>{p.t}{p.a ? " — " + p.a : ""}</s> : <>{p.t}{p.a ? " — " + p.a : ""}</>}
                  {p.ds.length ? " · " + (p.igual ? "ya lo tienes" : "parecido a «" + titulo(col, p.ds[0].e) + (autor(col, p.ds[0].e) ? " — " + autor(col, p.ds[0].e) : "") + "»")
                    + " en " + (listaDe(col, p.ds[0]?.e.lista || tab)?.nombre ?? "") : ""}
                </li>
              )) : <li style={{ color: "var(--muted)" }}>Nada todavía.</li>}
            </ul></div>
        </div>
        <div className="df"><button type="button" onClick={() => ref.current?.close()}>Cancelar</button>
          <button type="submit" className="primary" id="pegarOk" disabled={!validos.length}>{"Añadir " + validos.length}</button></div>
      </form>
    </dialog>
  );
}
