"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { PLANTILLAS, PLANTILLA_NOMBRES, campo } from "@/lib/modelo/plantillas";
import { clone, type Campo, type Coleccion, type Lista, type PlantillaCol } from "@/lib/modelo/tipos";
import { slug } from "@/lib/vista/comun";
import { useDialogo } from "./useDialogo";

type Borrador = PlantillaCol & { id?: string; _plantilla?: string };

const desde = (col: Coleccion | null): Borrador => {
  if (!col) return { ...PLANTILLAS.vacia(), _plantilla: "vacia" };
  const { elementos: _e, ...resto } = col;
  return clone(resto);
};

/** #dlgCol: crear (col = null, desde una plantilla) o editar una colección: nombre, campos y listas. */
export function DialogoColeccion({ col, ids, alCrear, alGuardar, alBorrar, alCerrar }: {
  col: Coleccion | null;
  /** ids de las colecciones que ya existen (para no repetir). */
  ids: string[];
  alCrear(nueva: Coleccion): void;
  alGuardar(antes: Coleccion, despues: Coleccion): void;
  alBorrar(c: Coleccion): void;
  alCerrar(): void;
}) {
  const ref = useDialogo(() => alCerrar());
  const [d, setD] = useState<Borrador>(() => desde(col));
  const [error, setError] = useState("");
  const foco = useRef<string | null>("#cNombre");
  useEffect(() => {
    if (!foco.current) return;
    const el = document.querySelector<HTMLElement>(foco.current); foco.current = null;
    ((el && !(el as HTMLButtonElement).disabled ? el : null) ?? document.getElementById("cNombre"))?.focus();
  });

  const conteo = useMemo(() => {
    const m = new Map<string, number>();
    if (col) for (const e of col.elementos) m.set(e.lista, (m.get(e.lista) || 0) + 1);
    return m;
  }, [col]);

  const ponerCampo = (i: number, p: Partial<Campo>) => setD((x) => ({ ...x, campos: x.campos.map((f, j) => (j === i ? { ...f, ...p } : f)) }));
  const ponerLista = (i: number, p: Partial<Lista>) => setD((x) => ({ ...x, listas: x.listas.map((l, j) => (j === i ? { ...l, ...p } : l)) }));
  const cambiar = (f: (x: Borrador) => Borrador, sel: string) => { foco.current = sel; setError(""); setD((x) => f(clone(x))); };

  const anadirCampo = () => cambiar((x) => { let k = "campo", n = 2; while (x.campos.some((f) => f.k === k)) k = "campo" + n++; x.campos.push(campo(k, "")); return x; }, "#cCampos .erow:last-child input");
  const anadirLista = () => cambiar((x) => {
    let id = "lista", n = 2; while (x.listas.some((l) => l.id === id)) id = "lista" + n++;
    x.listas.push({ id, nombre: "", ayuda: "", sube: "", baja: "", textoSube: "", textoBaja: "", marca: "", base: false }); return x;
  }, "#cListas .lcard:last-child input");
  const subirCampo = (i: number) => cambiar((x) => { [x.campos[i - 1], x.campos[i]] = [x.campos[i], x.campos[i - 1]]; return x; }, `#cCampos .erow[data-i="${i - 1}"] [data-cf=up]`);
  const quitarCampo = (i: number) => cambiar((x) => { const [f] = x.campos.splice(i, 1); if (x.agrupar === f.k) x.agrupar = ""; return x; }, "#cAddCampo");
  const subirLista = (i: number) => cambiar((x) => { [x.listas[i - 1], x.listas[i]] = [x.listas[i], x.listas[i - 1]]; return x; }, `#cListas .lcard[data-i="${i - 1}"] [data-cl=up]`);
  const quitarLista = (i: number) => cambiar((x) => {
    const [l] = x.listas.splice(i, 1);
    for (const y of x.listas) { if (y.sube === l.id) y.sube = ""; if (y.baja === l.id) y.baja = ""; }
    return x;
  }, "#cAddLista");

  const guardar = (ev: React.FormEvent) => {
    ev.preventDefault();
    const x = clone(d);
    x.nombre = x.nombre.trim();
    x.singular = x.singular.trim() || "elemento";
    x.textoFecha = (x.textoFecha || "").trim();
    for (const f of x.campos) f.nombre = f.nombre.trim();
    for (const l of x.listas) for (const k of ["nombre", "sube", "baja", "textoSube", "textoBaja", "ayuda", "marca"] as const) l[k] = (l[k] || "").trim();
    if (!x.nombre) return setError("Falta el nombre de la colección.");
    if (x.campos.some((f) => !f.nombre)) return setError("Hay un campo sin nombre.");
    if (x.listas.some((l) => !l.nombre)) return setError("Hay una lista sin nombre.");
    // claves de campos nuevos a partir del nombre
    const usadas = new Set(x.campos.filter((f) => !/^campo\d*$/.test(f.k)).map((f) => f.k));
    for (const f of x.campos) if (/^campo\d*$/.test(f.k) && !(col && col.campos.some((y) => y.k === f.k))) {
      let k = slug(f.nombre), n = 2; while (usadas.has(k)) k = slug(f.nombre) + n++;
      const viejo = f.k; f.k = k; usadas.add(k); if (x.agrupar === viejo) x.agrupar = k;
    }
    delete x._plantilla;
    if (col) {
      ref.current?.close();
      alGuardar(col, { ...x, id: col.id, elementos: col.elementos });
    } else {
      let id = slug(x.nombre), n = 2; while (ids.includes(id)) id = slug(x.nombre) + "-" + n++;
      ref.current?.close();
      alCrear({ ...x, id, elementos: [] });
    }
  };

  const opsLista = (propio: string) => [<option key="" value="">— ninguna —</option>,
    ...d.listas.filter((l) => l.id !== propio).map((l) => <option key={l.id} value={l.id}>{l.nombre || "(sin nombre)"}</option>)];

  return (
    <dialog id="dlgCol" ref={ref} aria-labelledby="dlgColT">
      <form method="dialog" id="formCol" onSubmit={guardar}>
        <div className="dh"><h2 id="dlgColT">{col ? "Editar colección" : "Nueva colección"}</h2><button type="button" className="quiet" onClick={() => ref.current?.close()}>Cerrar</button></div>
        <div className="db" id="colBody">
          {!col && <div><label htmlFor="cPlant">Plantilla</label>
            <select id="cPlant" value={d._plantilla} onChange={(e) => { const k = e.target.value; foco.current = "#cPlant"; setError(""); setD({ ...PLANTILLAS[k](), _plantilla: k }); }}>
              {Object.entries(PLANTILLA_NOMBRES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select></div>}
          <div className="grid2">
            <div><label htmlFor="cNombre">Nombre</label><input id="cNombre" value={d.nombre} required onChange={(e) => setD({ ...d, nombre: e.target.value })} /></div>
            <div><label htmlFor="cSing">Un elemento se llama</label><input id="cSing" value={d.singular} placeholder="libro" onChange={(e) => setD({ ...d, singular: e.target.value })} /></div>
          </div>
          <div><label>Campos (el primero es el título; el segundo, el autor)</label>
            <div className="edit-list" id="cCampos">
              {d.campos.map((f, i) => (
                <div className="erow" data-i={i} key={i}>
                  <input aria-label={"Nombre del campo " + (i + 1)} data-f="nombre" value={f.nombre} onChange={(e) => ponerCampo(i, { nombre: e.target.value })} />
                  <select aria-label={"Tipo del campo " + (i + 1)} data-f="tipo" value={f.tipo === "numero" ? "numero" : "texto"} onChange={(e) => ponerCampo(i, { tipo: e.target.value as Campo["tipo"] })}>
                    <option value="texto">Texto</option><option value="numero">Número</option>
                  </select>
                  <span style={{ display: "flex", gap: 4 }}>
                    <button type="button" className="ibtn" data-cf="up" aria-label={"Subir campo " + f.nombre} disabled={!i} onClick={() => subirCampo(i)}>↑</button>
                    <button type="button" className="ibtn" data-cf="del" aria-label={"Quitar campo " + f.nombre} disabled={d.campos.length <= 1} onClick={() => quitarCampo(i)}>✕</button>
                  </span>
                </div>
              ))}
            </div>
            <button type="button" id="cAddCampo" style={{ marginTop: 6 }} onClick={anadirCampo}>Añadir campo</button></div>
          <div className="grid2">
            <div><label htmlFor="cAgr">Agrupar y filtrar por</label>
              <select id="cAgr" value={d.agrupar} onChange={(e) => setD({ ...d, agrupar: e.target.value })}>
                <option value="">— ninguno —</option>
                {d.campos.map((f) => <option key={f.k} value={f.k}>{f.nombre}</option>)}
              </select></div>
            <div><label htmlFor="cFecha">Texto para la fecha</label><input id="cFecha" value={d.textoFecha || ""} placeholder="Fecha en que lo leí" onChange={(e) => setD({ ...d, textoFecha: e.target.value })} /></div>
          </div>
          <div><label>Listas, de la más lograda a la más lejana</label>
            <div className="edit-list" id="cListas">
              {d.listas.map((l, i) => {
                const n = conteo.get(l.id);
                return (
                  <div className="lcard" data-i={i} key={i}>
                    <div className="hd"><span className="n">{i + 1}</span>
                      <input aria-label={"Nombre de la lista " + (i + 1)} data-l="nombre" value={l.nombre} onChange={(e) => ponerLista(i, { nombre: e.target.value })} />
                      <button type="button" className="ibtn" data-cl="up" aria-label={"Subir lista " + l.nombre} disabled={!i} onClick={() => subirLista(i)}>↑</button>
                      <button type="button" className="ibtn" data-cl="del" aria-label={"Quitar lista " + l.nombre} disabled={!(d.listas.length > 1 && !n)}
                        title={n ? "Tiene " + n + " elementos: vacíala antes" : "Quitar"} onClick={() => quitarLista(i)}>✕</button></div>
                    <div className="grid2">
                      <div><label>✓ sube a</label><select data-l="sube" aria-label={"Destino de ✓ en " + l.nombre} value={l.sube || ""} onChange={(e) => ponerLista(i, { sube: e.target.value })}>{opsLista(l.id)}</select></div>
                      <div><label>Texto de ✓</label><input data-l="textoSube" value={l.textoSube || ""} aria-label={"Texto de ✓ en " + l.nombre} onChange={(e) => ponerLista(i, { textoSube: e.target.value })} /></div>
                    </div>
                    <div className="grid2">
                      <div><label>✕ baja a</label><select data-l="baja" aria-label={"Destino de ✕ en " + l.nombre} value={l.baja || ""} onChange={(e) => ponerLista(i, { baja: e.target.value })}>{opsLista(l.id)}</select></div>
                      <div><label>Texto de ✕</label><input data-l="textoBaja" value={l.textoBaja || ""} aria-label={"Texto de ✕ en " + l.nombre} onChange={(e) => ponerLista(i, { textoBaja: e.target.value })} /></div>
                    </div>
                    <div><label>Ayuda que se muestra arriba</label><input data-l="ayuda" value={l.ayuda || ""} aria-label={"Ayuda de " + l.nombre} onChange={(e) => ponerLista(i, { ayuda: e.target.value })} /></div>
                    <div className="grid2">
                      <div><label>Al llegar, anotar</label><input data-l="marca" value={l.marca || ""} placeholder="Ej.: la metí a mi playlist" aria-label={"Marca al llegar a " + l.nombre} onChange={(e) => ponerLista(i, { marca: e.target.value })} /></div>
                      <div><label>&nbsp;</label><label style={{ display: "flex", gap: 8, alignItems: "center", textTransform: "none", letterSpacing: 0, fontSize: 13, color: "var(--text)", minHeight: "var(--hit)" }}>
                        <input type="radio" name="cBase" data-l="base" checked={!!l.base}
                          onChange={() => setD((x) => ({ ...x, listas: x.listas.map((y, j) => ({ ...y, base: j === i })) }))} /> Lista base</label></div>
                    </div>
                  </div>
                );
              })}
            </div>
            <button type="button" id="cAddLista" style={{ marginTop: 6 }} onClick={anadirLista}>Añadir lista</button></div>
          {error && <p className="err-tx" role="alert">{error}</p>}
        </div>
        <div className="df">
          <button type="button" id="colBorrar" className="danger left" hidden={!col}
            onClick={() => {
              if (!col) return;
              if (!confirm("¿Borrar la colección «" + col.nombre + "» con sus " + col.elementos.length + " elementos? Se puede deshacer con Ctrl+Z mientras no cierres la app.")) return;
              ref.current?.close(); alBorrar(col);
            }}>Borrar colección</button>
          <button type="button" onClick={() => ref.current?.close()}>Cancelar</button>
          <button type="submit" className="primary">Guardar</button>
        </div>
      </form>
    </dialog>
  );
}
