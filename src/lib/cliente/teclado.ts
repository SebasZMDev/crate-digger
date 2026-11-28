// Atajos de teclado del HTML v1 (los del diálogo #dlgAyuda), como funciones puras: la UI decide qué hacer con cada uno.

export interface Tecla { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }

export type AtajoGlobal =
  | { t: "deshacer" } | { t: "rehacer" } | { t: "buscar" } | { t: "anadir" } | { t: "decidir" } | { t: "ayuda" }
  | { t: "esc" } | { t: "lista"; n: number };

export type AtajoFila = "abajo" | "arriba" | "inicio" | "fin" | "up" | "dn" | "mas1" | "sel" | "editar" | "borrar";

/** Campo de texto donde las teclas son del usuario (los checkbox y radio no cuentan). */
export function enCampo(el: EventTarget | null): boolean {
  return el instanceof Element && el.matches("input:not([type=checkbox]):not([type=radio]),textarea,select,[contenteditable]:not([contenteditable=false])");
}

/** Atajos de todo el documento. `campo`: el foco está en un campo de texto. */
export function atajoGlobal(ev: Tecla, campo: boolean): AtajoGlobal | null {
  const mod = ev.ctrlKey || ev.metaKey;
  if (mod && !ev.altKey && !campo && (ev.key === "z" || ev.key === "Z")) return { t: ev.shiftKey ? "rehacer" : "deshacer" };
  if (mod && !ev.altKey && !campo && (ev.key === "y" || ev.key === "Y")) return { t: "rehacer" };
  if (campo || mod || ev.altKey) return null;
  if (ev.key === "/") return { t: "buscar" };
  if (ev.key === "n" || ev.key === "N") return { t: "anadir" };
  if (ev.key === "d" || ev.key === "D") return { t: "decidir" };
  if (ev.key === "?") return { t: "ayuda" };
  if (ev.key === "Escape") return { t: "esc" };
  if (/^[1-9]$/.test(ev.key)) return { t: "lista", n: Number(ev.key) };
  return null;
}

/** Atajos con foco dentro de una fila. `enLaFila`: el foco está en la propia fila, no en uno de sus botones. */
export function atajoFila(ev: Tecla, enLaFila: boolean): AtajoFila | null {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return null;
  const k = ev.key;
  if (k === "ArrowDown" || k === "j") return "abajo";
  if (k === "ArrowUp" || k === "k") return "arriba";
  if (k === "Home") return "inicio";
  if (k === "End") return "fin";
  if (k === "s" || k === "S" || k === "+") return "up";
  if (k === "b" || k === "B" || k === "-") return "dn";
  if (k === "a" || k === "A") return "mas1";
  if (k === " " && enLaFila) return "sel";
  if (k === "Enter" && enLaFila) return "editar";
  if (k === "Delete") return "borrar";
  return null;
}
