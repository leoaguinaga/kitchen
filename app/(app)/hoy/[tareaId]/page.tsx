import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { requireSesion } from "@/shared/auth";
import { obtenerContextoFormularioTarea } from "@/features/registros/api/consultas";
import { FormularioRegistro } from "@/features/registros/ui/formulario-registro";
import { BarraNavegacion } from "@/shared/ui";
import { NOMBRE_ROL } from "../../navegacion";

export const metadata: Metadata = { title: "Registro" };

/** M2 / M12 / M13: llenar el registro de una tarea de Hoy. */
export default function Pagina({ params }: PageProps<"/hoy/[tareaId]">) {
  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col">
      <BarraNavegacion atras={{ href: "/hoy", etiqueta: "Hoy" }} />
      <Suspense fallback={<Esqueleto />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: Promise<{ tareaId: string }> }) {
  const { tareaId } = await params;
  const [sesion, contexto] = await Promise.all([requireSesion(), obtenerContextoFormularioTarea({ tareaId })]);
  if (!contexto?.tarea) notFound();
  if (contexto.tarea.estado === "HECHA") redirect(contexto.tarea.registroId ? `/registros/${contexto.tarea.registroId}` : "/hoy");
  return <FormularioRegistro contexto={contexto} firmante={{ nombre: sesion.nombre, rol: NOMBRE_ROL[sesion.rol] }} />;
}

function Esqueleto() {
  return (
    <div className="flex flex-col gap-4 px-4 lg:px-0" aria-busy>
      <div className="h-[41px] w-3/4 animate-pulse rounded-md bg-sunken" />
      <div className="h-[22px] w-40 animate-pulse rounded-full bg-sunken" />
      <div className="h-[118px] animate-pulse rounded-lg bg-surface" />
      <div className="h-[118px] animate-pulse rounded-lg bg-surface" />
    </div>
  );
}
