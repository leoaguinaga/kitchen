import type { NextRequest } from "next/server";
import { verificarRegistroPublico } from "@/features/registros/api/consultas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ codigo: string }> },
) {
  const { codigo } = await context.params;
  if (!codigo || codigo.trim().length < 4) {
    return Response.json(
      { error: "Código de verificación inválido." },
      { status: 400 },
    );
  }

  const resultado = await verificarRegistroPublico(codigo);
  if (!resultado) {
    return Response.json(
      { error: "No se encontró ningún registro con ese código." },
      { status: 404 },
    );
  }

  return Response.json(resultado, {
    headers: { "Cache-Control": "no-store" },
  });
}
