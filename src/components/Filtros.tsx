import type { Coleccion } from "@/lib/modelo/tipos";

/** Panel #filtros: chips de grupo de la lista actual, Agrupar y Orden. */
export function Filtros({ col, abierto, grupos, grupo, alGrupo, agrupar, alAgrupar, orden, alOrden }: {
  col: Coleccion;
  abierto: boolean;
  /** [grupo, cuenta] de la lista actual, de más a menos. */
  grupos: [string, number][];
  grupo: string;
  alGrupo(g: string): void;
  agrupar: boolean;
  alAgrupar(v: boolean): void;
  orden: string;
  alOrden(v: string): void;
}) {
  const chip = (g: string, n?: number) => (
    <button key={g} type="button" className="chip" data-g={g} aria-pressed={g === grupo}
      onClick={(ev) => { alGrupo(g); ev.currentTarget.focus(); }}>
      {g || "Todos"}{n != null && <small>{n}</small>}
    </button>
  );
  return (
    <div className="filtros-w">
      <div id="filtros" hidden={!abierto}>
        <div className="chips" id="chips" role="group" aria-label="Filtrar por grupo">
          {col.agrupar
            ? <>{chip("")}{grupos.map(([g, n]) => chip(g, n))}</>
            : <span className="mono" style={{ color: "var(--muted)", fontSize: 12 }}>Esta colección no agrupa por ningún campo.</span>}
        </div>
        <div className="frow">
          <label><input type="checkbox" id="optAgrupar" checked={agrupar} onChange={(e) => alAgrupar(e.target.checked)} /> Agrupar</label>
          <label>Orden <select id="optOrden" value={orden} onChange={(e) => alOrden(e.target.value)}>
            <option value="orig">Original</option>
            <option value="titulo">Título A–Z</option>
            <option value="autor">{(col.campos[1] ? col.campos[1].nombre : "Segundo campo") + " A–Z"}</option>
            <option value="reciente">Movidos hace poco</option>
            <option value="valor">Valoración</option>
          </select></label>
        </div>
      </div>
    </div>
  );
}
