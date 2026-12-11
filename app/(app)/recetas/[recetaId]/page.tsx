import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { obtenerDetalleReceta } from "@/features/recetas";
import { CalcularProduccion } from "@/features/recetas/ui/calcular-produccion";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion, Boton } from "@/shared/ui";

export const metadata: Metadata = { title: "Receta" };

/** M24 · Calcular «producir N» contra el stock y confirmar (M25). */
export default function Pagina({ params }: PageProps<"/recetas/[recetaId]">) {
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col">
      <Suspense fallback={<div className="mx-4 mt-16 h-96 animate-pulse rounded-lg bg-surface lg:mx-0" />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: Pick<PageProps<"/recetas/[recetaId]">, "params">) {
  const { recetaId } = await params;
  const [sesion, receta] = await Promise.all([requireSesion(), obtenerDetalleReceta(recetaId)]);
  if (!receta) notFound();
  const gestiona = sesion.rol !== "OPERARIO";
  const editar = gestiona ? (
    <Boton href={`/recetas/${receta.id}/editar`} tamano="mediano" estilo="gris" icono="pencil">
      Editar
    </Boton>
  ) : null;

  return (
    <>
      <div className="lg:hidden">
        <BarraNavegacion atras={{ href: "/recetas", etiqueta: "Recetas" }} accion={editar} />
      </div>
      <header className="flex items-end justify-between gap-3 px-4 pt-1 pb-4 lg:px-0">
        <div className="flex flex-col gap-1">
          <Link href="/recetas" className="hidden text-footnote text-fg-secondary hover:text-fg lg:block">
            Recetario
          </Link>
          <h1 className="text-title-1 text-balance">{receta.nombre}</h1>
          <p className="text-subheadline text-fg-secondary">
            Rinde {receta.rendimientoUnidades} {receta.unidadRendimiento}
            {receta.mermaPct ? ` · merma ${String(receta.mermaPct).replace(".", ",")} %` : ""}
          </p>
        </div>
        <div className="hidden lg:block">{editar}</div>
      </header>
      <CalcularProduccion receta={receta} verCostos={gestiona} />
    </>
  );
}
