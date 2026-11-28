import { memo } from "react";
import { campoTotal } from "@/lib/modelo/plantillas";
import type { Coleccion, Elemento, Lista, Registro } from "@/lib/modelo/tipos";
import { textoAvance } from "@/lib/vista/avance";
import { listaDe, titulo } from "@/lib/vista/comun";
import { textoBoton } from "@/lib/vista/visibles";

const fCorta = (iso: string) => new Date(iso).toLocaleDateString("es", { day: "numeric", month: "short" });
const fDia = (ymd: string) => { const [y, m, d] = ymd.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" }); };

/**
 * Una fila (filaHTML del HTML v1). Los clics y teclas se atienden por delegación en #list (data-a), así la fila
 * solo se vuelve a pintar si cambia su elemento, su selección o el esquema de la colección.
 * `col` es el esquema (campos, listas, agrupar…); sus `elementos` no se leen aquí.
 */
export const Fila = memo(function Fila({ col, l, e, sel, agrupar, lleg, arrastrable }: {
  col: Coleccion; l: Lista; e: Elemento; sel: boolean; agrupar: boolean; lleg?: Registro; arrastrable: boolean;
}) {
  const tt = titulo(col, e);
  const ct = campoTotal(col, e);
  const conAvance = !!ct && (e.avance != null || l.id === "encurso");
  const meta = col.campos.slice(1)
    .filter((f) => (f.k !== col.agrupar || !agrupar) && !(conAvance && f === ct) && e.v[f.k] !== "" && e.v[f.k] != null)
    .map((f) => (f.tipo === "numero" && f.k !== "year" ? e.v[f.k] + " " + f.nombre.toLowerCase() : String(e.v[f.k])));
  const av = conAvance ? textoAvance(col, e) : null;
  const tags: React.ReactNode[] = [];
  if (av && ct) tags.push(<span key="av" className="tag av" style={{ "--p": av.pct + "%" } as React.CSSProperties} aria-label={`Avance: ${av.n}${av.tot ? " de " + av.tot : ""} ${ct.nombre.toLowerCase()}`}>{av.txt}</span>);
  if (e.nota) tags.push(<span key="nota" className="tag">{e.nota}</span>);
  if (e.aviso) tags.push(<span key="aviso" className="tag warn">ya tienes otra versión: {e.aviso}</span>);
  if (l.marca && lleg && !e.base) tags.push(<span key="marca" className="tag okt">{l.marca} · {fCorta(lleg.t)}</span>);
  if (e.valor) tags.push(<span key="valor" className="tag val" aria-label={`Valoración ${e.valor} de 5`}>{"★".repeat(e.valor) + "☆".repeat(5 - e.valor)}</span>);
  if (e.fecha) tags.push(<span key="fecha" className="tag dim" title={col.textoFecha || "Fecha"}>{fDia(e.fecha)}</span>);
  if (e.fuente) tags.push(<span key="fuente" className="tag dim">vía {e.fuente}</span>);
  if (e.base) tags.push(<span key="base" className="tag dim" title="Original de la lista base: no se mueve">original</span>);
  const up = !e.base && listaDe(col, l.sube) ? textoBoton(col, l, "up") : "";
  const dn = !e.base && listaDe(col, l.baja) ? textoBoton(col, l, "dn") : "";

  return (
    <div className={"row" + (sel ? " sel" : "")} role="listitem" data-id={e.id} tabIndex={-1} draggable={arrastrable && !e.base ? true : undefined} aria-label={tt}>
      <label className="ck"><input type="checkbox" data-a="sel" checked={sel} readOnly aria-label={`Seleccionar «${tt}»`} /></label>
      <div className="t">
        <button type="button" className="tt" data-a="edit" aria-label={`Editar «${tt}»`}>{tt}</button>
        {meta.length > 0 && <div className="meta">{meta.join(" · ")}</div>}
        {tags.length > 0 && <div className="tags">{tags}</div>}
      </div>
      <div className="mv">
        {av && ct && l.id === "encurso" && (
          <button type="button" className="mas" data-a="mas1" title="Sumar uno (A)" aria-label={`Sumar 1 a ${ct.nombre.toLowerCase()}: «${tt}», van ${av.n}`}
            disabled={!!av.tot && av.n >= av.tot}>+1</button>
        )}
        {up ? <button type="button" className="up" data-a="up" title={up} aria-label={`${up}: «${tt}»`}>✓</button> : <span className="ph" aria-hidden="true" />}
        {dn ? <button type="button" className="dn" data-a="dn" title={dn} aria-label={`${dn}: «${tt}»`}>✕</button> : <span className="ph" aria-hidden="true" />}
      </div>
    </div>
  );
});
