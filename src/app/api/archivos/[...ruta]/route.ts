import { NextResponse } from "next/server";
import {
  Conflicto, ErrorDisco, Invalido, NoEncontrado, RespaldoFallido, guardarArchivo, leerArchivoConVersion,
} from "@/lib/servidor/archivos";
import { migrar } from "@/lib/modelo/migrar";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ ruta: string[] }> };

const nombreDe = async (ctx: Ctx) => (await ctx.params).ruta.map(decodeURIComponent).join("/");

function traducir(e: unknown) {
  if (e instanceof NoEncontrado) return NextResponse.json({ error: e.message }, { status: 404 });
  if (e instanceof Invalido) return NextResponse.json({ error: e.message }, { status: 400 });
  if (e instanceof RespaldoFallido || e instanceof ErrorDisco) return NextResponse.json({ error: e.message }, { status: 500 });
  if (e instanceof Conflicto) return NextResponse.json({ error: e.message, enDisco: e.enDisco, version: e.version }, { status: 409 });
  return NextResponse.json({ error: "Error interno del servidor." }, { status: 500 });
}

// La versión (hash de los bytes del archivo) va en ETag: es la base que el cliente manda al guardar.
export async function GET(_req: Request, ctx: Ctx) {
  try {
    const { db, version } = await leerArchivoConVersion(await nombreDe(ctx));
    return NextResponse.json(db, { headers: { ETag: `"${version}"`, "Cache-Control": "no-store" } });
  } catch (e) { return traducir(e); }
}

export async function PUT(req: Request, ctx: Ctx) {
  try {
    const nombre = await nombreDe(ctx);
    const cuerpo = await req.json().catch(() => null);
    if (!cuerpo || (cuerpo.base !== null && typeof cuerpo.base !== "string")) throw new Invalido("Cuerpo no válido.");
    let db;
    try { db = migrar(cuerpo.db); } catch (e) { throw new Invalido(e instanceof Error ? e.message : "Datos no válidos."); }
    return NextResponse.json(await guardarArchivo(nombre, db, cuerpo.base));
  } catch (e) { return traducir(e); }
}
