import { NextResponse } from "next/server";
import { Invalido, crearArchivo, listarArchivos } from "@/lib/servidor/archivos";
import { migrar } from "@/lib/modelo/migrar";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(await listarArchivos());
}

export async function POST(req: Request) {
  try {
    const cuerpo = await req.json().catch(() => null);
    if (!cuerpo || typeof cuerpo.nombre !== "string") throw new Invalido("Falta el nombre.");
    let db;
    try { db = migrar(cuerpo.db); } catch (e) { throw new Invalido(e instanceof Error ? e.message : "Datos no válidos."); }
    await crearArchivo(cuerpo.nombre, db);
    return NextResponse.json({ nombre: cuerpo.nombre }, { status: 201 });
  } catch (e) {
    if (e instanceof Invalido) return NextResponse.json({ error: e.message }, { status: 400 });
    return NextResponse.json({ error: "Error interno." }, { status: 500 });
  }
}
