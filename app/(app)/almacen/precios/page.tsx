import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { listarLotesPrecioPendiente } from "@/features/almacen";
import { PreciosPendientes } from "@/features/almacen/ui/precios-pendientes";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion } from "@/shared/ui";

export const metadata: Metadata = { title: "Precios pendientes" };

/** W14 · Lotes que llegaron sin precio: se completan con la factura. */
export default function Pagina() {
  return (
    <main className="flex flex-col gap-4 pb-8">
      <div className="lg:hidden">
        <BarraNavegacion atras={{ href: "/almacen", etiqueta: "Almacén" }} />
      </div>
      <header className="flex flex-col gap-0.5 px-4 pt-1 lg:px-0">
        <Link href="/almacen" className="hidden text-footnote text-fg-secondary hover:text-fg lg:block">
          Almacén
        </Link>
        <h1 className="text-large-title">Precios pendientes</h1>
      </header>
      <div className="px-4 lg:px-0">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-surface" />}>
          <Contenido />
        </Suspense>
      </div>
    </main>
  );
}

async function Contenido() {
  if ((await requireSesion()).rol === "OPERARIO") redirect("/almacen");
  const lotes = await listarLotesPrecioPendiente();
  return <PreciosPendientes lotes={lotes} />;
}
