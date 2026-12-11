import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { listarInsumos } from "@/features/almacen";
import { obtenerDetalleReceta } from "@/features/recetas";
import { EditorReceta } from "@/features/recetas/ui/editor-receta";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion } from "@/shared/ui";

export const metadata: Metadata = { title: "Editar receta" };

/** W17 · Editar receta con costo y margen. */
export default function Pagina({ params }: PageProps<"/recetas/[recetaId]/editar">) {
  return (
    <Suspense fallback={<div className="mx-4 mt-16 h-96 animate-pulse rounded-lg bg-surface lg:mx-0" />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: Pick<PageProps<"/recetas/[recetaId]/editar">, "params">) {
  const { recetaId } = await params;
  if ((await requireSesion()).rol === "OPERARIO") redirect(`/recetas/${recetaId}`);
  const [receta, insumos] = await Promise.all([obtenerDetalleReceta(recetaId), listarInsumos({ soloActivos: true })]);
  if (!receta) notFound();
  return (
    <>
      <div className="lg:hidden">
        <BarraNavegacion atras={{ href: `/recetas/${receta.id}`, etiqueta: "Receta" }} />
      </div>
      <EditorReceta
        receta={receta}
        insumos={insumos.map((i) => ({ id: i.id, nombre: i.nombre, unidad: i.unidad, costoPromedioUnitario: i.costoPromedioUnitario, precioPendiente: i.lotesPrecioPendiente > 0 }))}
      />
    </>
  );
}
