import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { listarEquipos } from "@/features/equipo/api/consultas";
import { obtenerDetalleRegistro } from "@/features/registros/api/consultas";
import { CorregirRegistro } from "@/features/registros/ui/corregir-registro";
import { diaCorto, hora } from "@/features/registros/ui/formato";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion } from "@/shared/ui";
import { NOMBRE_ROL } from "../../../navegacion";

export const metadata: Metadata = { title: "Corregir registro" };

/** M16 · Corregir registro (nueva versión con motivo). */
export default function Pagina({ params }: PageProps<"/registros/[id]/corregir">) {
  return (
    <div className="flex flex-col">
      <Suspense fallback={<div className="mx-4 h-64 animate-pulse rounded-lg bg-surface lg:mx-0" aria-busy />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [sesion, registro, equipos] = await Promise.all([requireSesion(), obtenerDetalleRegistro(id), listarEquipos()]);
  if (!registro) notFound();
  if (registro.estado !== "FIRMADO") {
    const vigente = registro.versiones.find((v) => v.estado === "FIRMADO");
    redirect(`/registros/${vigente?.id ?? id}`);
  }
  return (
    <>
      <BarraNavegacion atras={{ href: `/registros/${id}`, etiqueta: "Cancelar" }} />
      <header className="flex flex-col gap-1 px-4 pb-4 lg:px-0">
        <h1 className="text-large-title">Corregir registro</h1>
        <p className="text-subheadline text-fg-secondary">
          {registro.titulo} · {diaCorto(registro.firmadoEn)}, {hora(registro.firmadoEn)}
        </p>
      </header>
      <CorregirRegistro registro={registro} equipos={equipos} firmante={`${sesion.nombre} · ${NOMBRE_ROL[sesion.rol]}`} />
    </>
  );
}
