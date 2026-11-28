"use client";
import type { Coleccion, Registro } from "@/lib/modelo/tipos";
import { datosStats } from "@/lib/vista/stats";
import { useDialogo } from "./useDialogo";

/** Barras horizontales (barrasH): un <dl> con el nombre, la barra y el valor escrito al lado. */
function Barras({ filas, unidad }: { filas: [string, number][]; unidad: string }) {
  const max = Math.max(1, ...filas.map((f) => f[1]));
  return (
    <dl className="hb" aria-label={unidad}>
      {filas.map(([n, v], i) => [
        <dt key={"n" + i} className="n">{n}</dt>,
        <dd key={"b" + i} className="b" title={n + ": " + v}><i aria-hidden="true" style={{ width: Math.round((v / max) * 82) + "%" }} />{v}</dd>,
      ])}
    </dl>
  );
}

/** #dlgStats (abrirStats): cifras, por lista, por grupo, terminados por mes y valoraciones de la colección actual. */
export function Estadisticas({ col, registro, alCerrar }: { col: Coleccion; registro: Registro[]; alCerrar(): void }) {
  const ref = useDialogo(() => alCerrar());
  const d = datosStats(col, registro);
  const nomMetas = col.listas.filter((l) => d.metas.has(l.id)).map((l) => l.nombre).join(" o ");
  const maxM = Math.max(1, ...d.meses.map((m) => m.n));
  const mesCorto = (m: { d: Date }) => m.d.toLocaleDateString("es", { month: "short" }).replace(".", "");
  const mesLargo = (m: { d: Date }) => m.d.toLocaleDateString("es", { month: "long", year: "numeric" });
  const hero: [string | number, string][] = [[d.total, "en total"], [d.esteAno, "terminados este año"]];
  if (d.enCurso) hero.push([d.enCurso, "en curso"]);
  hero.push([d.val ? d.media.toFixed(1).replace(".", ",") + " ★" : "—", d.val ? "valoración media (" + d.val + ")" : "sin valoraciones"]);
  const hayTerminados = d.meses.some((m) => m.n);
  const grupo = d.fg ? d.fg.nombre.toLowerCase() : "";
  return (
    <dialog id="dlgStats" ref={ref} aria-labelledby="dlgStatsT">
      <div className="dh"><h2 id="dlgStatsT">{"Estadísticas de " + col.nombre}</h2><button type="button" className="quiet" onClick={() => ref.current?.close()}>Cerrar</button></div>
      <div className="db" id="statsCuerpo">
        <div className="st-hero">{hero.map(([n, t]) => <div key={t}><b>{String(n)}</b><span>{t}</span></div>)}</div>
        <section className="st-sec"><h3>Por lista</h3><Barras filas={d.porLista} unidad="Elementos por lista" /></section>
        {d.fg && d.grupos.length > 0 && <section className="st-sec"><h3>{"Por " + grupo}</h3><Barras filas={d.grupos} unidad={"Elementos por " + grupo} /></section>}
        <section className="st-sec">
          <h3>Terminados por mes</h3>
          <p className="sub">{"Llegaron a " + nomMetas + " en los últimos 12 meses."}</p>
          {!hayTerminados ? <p className="sub" style={{ color: "var(--text)" }}>Nada terminado en este periodo.</p> : <>
            <div className="cols" aria-hidden="true">
              {d.meses.map((m) => {
                const h = Math.round((m.n / maxM) * 100);
                return (
                  <div key={m.k} title={mesLargo(m) + ": " + m.n}>
                    {m.n > 0 && <em style={{ bottom: `calc(${h}% + 2px)` }}>{m.n === maxM ? m.n : ""}</em>}
                    <i style={{ height: h + "%" }} />
                  </div>
                );
              })}
            </div>
            <div className="cols-x" aria-hidden="true">{d.meses.map((m) => <span key={m.k}>{mesCorto(m)}</span>)}</div>
            <table className="sr">
              <caption>Terminados por mes</caption>
              <thead><tr><th scope="col">Mes</th><th scope="col">Terminados</th></tr></thead>
              <tbody>{d.meses.map((m) => <tr key={m.k}><th scope="row">{mesLargo(m)}</th><td>{m.n}</td></tr>)}</tbody>
            </table>
          </>}
        </section>
        {d.val > 0 && <section className="st-sec"><h3>Valoraciones</h3><Barras filas={d.porValor} unidad="Elementos por valoración" /></section>}
      </div>
    </dialog>
  );
}
