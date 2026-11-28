import type { Coleccion, Elemento, Lista } from "@/lib/modelo/tipos";
export { titulo } from "@/lib/estado/acciones";

export const norm = (s: unknown): string => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const slug = (s: string): string => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";
export const fHora = (iso: string): string => new Date(iso).toLocaleString("es", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const listaDe = (col: Coleccion, id: string): Lista | undefined => col.listas.find((l) => l.id === id);
/** Pestaña al entrar por primera vez: la segunda lista; si está vacía, la primera que tenga algo. */
export const pestanaInicial = (col: Coleccion): string | undefined => {
  const llena = (l?: Lista) => !!l && col.elementos.some((e) => e.lista === l.id);
  const segunda = col.listas[1] || col.listas[0];
  return (llena(segunda) ? segunda : col.listas.find(llena) || segunda)?.id;
};
export const autor = (col: Coleccion, e: Elemento): string => (col.campos[1] ? String(e.v[col.campos[1].k] || "") : "");
export const grupoDe = (col: Coleccion, e: Elemento): string => {
  const f = col.agrupar ? col.campos.find((x) => x.k === col.agrupar) : undefined;
  return f ? String(e.v[col.agrupar] ?? "").trim() || "Sin " + f.nombre.toLowerCase() : "";
};
