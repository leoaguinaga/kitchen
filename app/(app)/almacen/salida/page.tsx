import type { Metadata } from "next";
import { Suspense } from "react";
import { listarInsumos, obtenerDetalleInsumo } from "@/features/almacen";
import { RegistrarSalida } from "@/features/almacen/ui/registrar-salida";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion } from "@/shared/ui";
import { NOMBRE_ROL } from "../../navegacion";

export const metadata: Metadata = { title: "Registrar salida" };

/** M22 · Registrar salida de almacén (producción, merma o vencido) con descuento FEFO. */
export default function Pagina({ searchParams }: PageProps<"/almacen/salida">) {
  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col">
      <BarraNavegacion atras={{ href: "/almacen", etiqueta: "Almacén" }} />
      <Suspense fallback={<div className="mx-4 h-96 animate-pulse rounded-lg bg-surface lg:mx-0" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Contenido({ searchParams }: Pick<PageProps<"/almacen/salida">, "searchParams">) {
  const { insumo } = await searchParams;
  const [sesion, insumos] = await Promise.all([requireSesion(), listarInsumos({ soloActivos: true })]);
  const elegido = typeof insumo === "string" && insumos.some((i) => i.id === insumo) ? insumo : null;
  const detalle = elegido ? await obtenerDetalleInsumo(elegido) : null;
  return (
    <RegistrarSalida
      insumos={insumos.map((i) => ({ id: i.id, nombre: i.nombre, unidad: i.unidad, stockActual: i.stockActual, stockMinimo: i.stockMinimo, lotesActivos: i.lotesActivos }))}
      insumoId={elegido}
      lotes={detalle?.lotes ?? []}
      quien={`${sesion.nombre} · ${NOMBRE_ROL[sesion.rol]}`}
    />
  );
}
