import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { listarInsumos, listarProveedores, registrarIngresoAction } from "@/features/almacen";
import { listarPlantillas, obtenerContextoFormularioTarea } from "@/features/registros";
import { FormularioRegistro } from "@/features/registros/ui/formulario-registro";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion } from "@/shared/ui";
import { NOMBRE_ROL } from "../../navegacion";

export const metadata: Metadata = { title: "Recepción de materia prima" };

/**
 * M5 · Recepción con precio. Es el registro sanitario de recepción (RM 1020-2010) y, al firmarlo, crea el lote en
 * almacén con su precio (o «precio pendiente»).
 */
export default function Pagina() {
  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col">
      <BarraNavegacion atras={{ href: "/almacen", etiqueta: "Almacén" }} />
      <Suspense fallback={<div className="mx-4 h-96 animate-pulse rounded-lg bg-surface lg:mx-0" />}>
        <Contenido />
      </Suspense>
    </div>
  );
}

async function Contenido() {
  const [sesion, plantillas, insumos, proveedores] = await Promise.all([requireSesion(), listarPlantillas(), listarInsumos({ soloActivos: true }), listarProveedores()]);
  const plantilla = plantillas.find((p) => p.categoria === "RECEPCION");
  if (!plantilla) notFound();
  const contexto = await obtenerContextoFormularioTarea({ plantillaId: plantilla.id });
  if (!contexto) notFound();

  return (
    <FormularioRegistro
      contexto={contexto}
      firmante={{ nombre: sesion.nombre, rol: NOMBRE_ROL[sesion.rol] }}
      usuarioId={sesion.usuarioId}
      recepcion={{
        insumos: insumos.map((i) => ({ id: i.id, nombre: i.nombre, unidad: i.unidad, unidadPresentacion: i.unidadPresentacion, ultimoPrecioPresentacion: i.ultimoPrecioPresentacion })),
        proveedores: proveedores.filter((p) => p.activo).map((p) => p.nombre),
        registrarIngreso: registrarIngresoAction,
      }}
    />
  );
}
