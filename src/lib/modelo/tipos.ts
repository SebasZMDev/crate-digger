// Formato v1 del archivo (ver README). Debe seguir siendo compatible con la app HTML anterior.

export const VERSION = 1;
export const FORMATO = "listas-zm";

export type TipoCampo = "texto" | "numero";

export interface Campo {
  k: string;
  nombre: string;
  tipo: TipoCampo;
}

export interface Lista {
  id: string;
  nombre: string;
  ayuda?: string;
  sube: string;
  baja: string;
  textoSube?: string;
  textoBaja?: string;
  marca?: string;
  base?: boolean;
}

export type Valor = string | number;

export interface Elemento {
  id: number;
  lista: string;
  v: Record<string, Valor>;
  nota?: string;
  valor?: number;
  fecha?: string;
  fuente?: string;
  aviso?: string;
  base?: boolean;
  alta?: string;
  avance?: number;
}

export interface Coleccion {
  id: string;
  nombre: string;
  singular: string;
  textoFecha?: string;
  agrupar: string;
  avance?: boolean;
  campos: Campo[];
  listas: Lista[];
  elementos: Elemento[];
}

export interface Registro {
  t: string;
  c: string;
  id: number;
  tipo: string;
  de?: string;
  a?: string;
  titulo?: string;
}

export interface DB {
  formato: string;
  version: number;
  incluidas?: string[];
  creado: string;
  actualizado: string;
  siguienteId: number;
  colecciones: Coleccion[];
  registro: Registro[];
}

/** Plantilla de colección: todo menos id y elementos. */
export type PlantillaCol = Omit<Coleccion, "id" | "elementos">;

export const clone = <T>(o: T): T => (o == null ? o : structuredClone(o));
export const hoyISO = (): string => new Date().toISOString();
