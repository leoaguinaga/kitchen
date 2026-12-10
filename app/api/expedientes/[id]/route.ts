import { NextResponse, type NextRequest } from "next/server";
import { obtenerUrlDescargaExpediente } from "@/features/registros/infrastructure/expedientes-repo-prisma";
import { requireSesionApi } from "@/shared/auth";
import { esErrorDominio } from "@/shared/kernel";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireSesionApi({ roles: ["DUENO", "SUPERVISOR"] });
    const { id } = await context.params;
    const descarga = await obtenerUrlDescargaExpediente(ctx, id);

    if (!descarga) {
      return Response.json(
        { error: "Expediente no encontrado." },
        { status: 404 },
      );
    }

    return NextResponse.redirect(descarga.url, { status: 302 });
  } catch (error) {
    if (esErrorDominio(error)) {
      const status =
        error.codigo === "NO_AUTENTICADO"
          ? 401
          : error.codigo === "NO_AUTORIZADO"
            ? 403
            : 400;
      return Response.json(
        { error: error.message, codigo: error.codigo },
        { status },
      );
    }
    return Response.json(
      { error: "No se pudo descargar el expediente." },
      { status: 500 },
    );
  }
}
