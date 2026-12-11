import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { listarInsumos } from "@/features/almacen";
import { EditorReceta } from "@/features/recetas/ui/editor-receta";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion } from "@/shared/ui";

export const metadata: Metadata = { title: "Nueva receta" };

/** W17 · Nueva receta. */
export default function Pagina() {
  return (
    <Suspense fallback={<div className="mx-4 mt-16 h-96 animate-pulse rounded-lg bg-surface lg:mx-0" />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  if ((await requireSesion()).rol === "OPERARIO") redirect("/recetas");
  const insumos = await listarInsumos({ soloActivos: true });
  return (
    <>
      <div className="lg:hidden">
        <BarraNavegacion atras={{ href: "/recetas", etiqueta: "Recetas" }} />
      </div>
      <EditorReceta
        receta={null}
        insumos={insumos.map((i) => ({ id: i.id, nombre: i.nombre, unidad: i.unidad, costoPromedioUnitario: i.costoPromedioUnitario, precioPendiente: i.lotesPrecioPendiente > 0 }))}
      />
    </>
  );
}
