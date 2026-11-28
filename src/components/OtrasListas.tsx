import { useEffect, useMemo, useState } from "react";
import { rutaApi } from "@/lib/cliente/rutas";
import type { DB } from "@/lib/modelo/tipos";
import { buscarEnOtras, type Hallazgo } from "@/lib/vista/global";

const MAX = 30;
type Fuente = { archivo: string; db: DB };

/** Coincidencias de la búsqueda en las demás pestañas, colecciones y archivos. Solo lee. */
export function OtrasListas({ q, db, aqui, archivos, alIr }: {
  q: string;
  /** El archivo abierto, tal como está en memoria. */
  db: DB;
  aqui: { archivo: string; col: string; lista: string };
  archivos: string[];
  alIr(h: Hallazgo): void;
}) {
  const buscando = !!q.trim();
  const [leidos, setLeidos] = useState<Fuente[]>([]);

  // Se leen al empezar cada búsqueda (de vacía a con texto), no en cada tecla
  useEffect(() => {
    if (!buscando) return;
    let cancelado = false;
    void Promise.all(archivos.filter((a) => a !== aqui.archivo).map(async (archivo): Promise<Fuente | null> => {
      try {
        const r = await fetch(rutaApi(archivo), { cache: "no-store" });
        return r.ok ? { archivo, db: (await r.json()) as DB } : null;
      } catch { return null; }
    })).then((f) => { if (!cancelado) setLeidos(f.filter((x) => x !== null)); });
    return () => { cancelado = true; setLeidos([]); };
  }, [buscando, archivos, aqui.archivo]);

  const res = useMemo(
    () => (buscando ? buscarEnOtras([{ archivo: aqui.archivo, db }, ...leidos], q, aqui) : []),
    [buscando, q, db, leidos, aqui],
  );
  if (!res.length) return null;
  return (
    <section id="otras" aria-labelledby="otras-t">
      <h2 id="otras-t" className="grp">En otras listas · {res.length}</h2>
      <ul className="rows">
        {res.slice(0, MAX).map((h) => (
          <li key={h.archivo + ":" + h.id}>
            <button type="button" onClick={() => alIr(h)}>
              <span>{h.titulo}</span>
              <small>{h.coleccion} › {h.lista}</small>
            </button>
          </li>
        ))}
      </ul>
      {res.length > MAX && <p className="otras-mas">y {res.length - MAX} más</p>}
    </section>
  );
}
