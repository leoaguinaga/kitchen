import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { listarRegistros, obtenerTareasHoy } from "@/features/registros/api/consultas";
import { FormularioDelDia } from "@/features/registros/ui/formulario-del-dia";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion } from "@/shared/ui";

export const metadata: Metadata = { title: "Formulario de hoy" };

/** Un formulario en el día (dueño y supervisor): pendientes para llenar, atrasados y firmados. */
export default function Pagina({ params }: PageProps<"/hoy/formulario/[plantillaId]">) {
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col">
      <BarraNavegacion atras={{ href: "/hoy", etiqueta: "Resumen" }} />
      <Suspense fallback={<Esqueleto />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: Pick<PageProps<"/hoy/formulario/[plantillaId]">, "params">) {
  const { plantillaId } = await params;
  const sesion = await requireSesion();
  if (sesion.rol === "OPERARIO") redirect("/hoy");

  const hoy = await obtenerTareasHoy();
  const firmados = await listarRegistros({ plantillaId, desde: hoy.fecha, hasta: hoy.fecha });
  const tareas = hoy.tareas.filter((t) => t.plantillaId === plantillaId);
  if (tareas.length === 0 && firmados.length === 0) redirect("/hoy");

  return <FormularioDelDia plantillaId={plantillaId} fecha={hoy.fecha} tareas={tareas} firmados={firmados} />;
}

function Esqueleto() {
  return (
    <div className="flex animate-pulse flex-col gap-6 px-4 pt-1 lg:px-0" aria-busy>
      <div className="h-10 w-2/3 rounded-md bg-sunken" />
      <div className="h-28 rounded-lg bg-surface" />
      <div className="h-48 rounded-lg bg-surface" />
    </div>
  );
}
