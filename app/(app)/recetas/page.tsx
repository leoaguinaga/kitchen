import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listarRecetas } from "@/features/recetas";
import { requireSesion } from "@/shared/auth";
import { Boton, EtiquetaEstado, Icono, Lista, TituloGrande, cn, soles } from "@/shared/ui";

export const metadata: Metadata = { title: "Recetas" };

/** M23 (celular) y Recetario (web): recetas activas. El operario las ve sin costos. */
export default function Pagina() {
  return (
    <Suspense fallback={<div className="mx-4 mt-16 h-80 animate-pulse rounded-lg bg-surface lg:mx-0" />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const [sesion, recetas] = await Promise.all([requireSesion(), listarRecetas({ soloActivas: true })]);
  const gestiona = sesion.rol !== "OPERARIO";
  const rinde = (r: (typeof recetas)[number]) => `Rinde ${r.rendimientoUnidades} ${r.unidadRendimiento} · ${r.cantidadInsumos} ${r.cantidadInsumos === 1 ? "insumo" : "insumos"}`;

  return (
    <main className="flex flex-col gap-4 pb-6">
      <div className="lg:hidden">
        <TituloGrande titulo="Recetas" />
      </div>
      <header className="hidden items-center justify-between gap-3 pt-1 lg:flex">
        <h1 className="text-large-title">Recetario</h1>
        {gestiona ? (
          <Boton href="/recetas/nueva" tamano="mediano" icono="plus">
            Nueva receta
          </Boton>
        ) : null}
      </header>

      {recetas.length === 0 ? (
        <div className="mx-4 flex flex-col items-center gap-3 rounded-lg bg-surface p-8 text-center lg:mx-0">
          <Icono nombre="book" tamano={28} className="text-fg-tertiary" />
          <p className="text-subheadline text-fg-secondary">{gestiona ? "Todavía no hay recetas. Crea la primera con sus insumos en gramos." : "Todavía no hay recetas activas."}</p>
          {gestiona ? (
            <Boton href="/recetas/nueva" tamano="mediano">
              Nueva receta
            </Boton>
          ) : null}
        </div>
      ) : (
        <>
          <Lista className="mx-4 lg:hidden">
            {recetas.map((r) => (
              <Link key={r.id} href={`/recetas/${r.id}`} className="relative flex min-h-[64px] items-center gap-3 py-2.5 pr-3 pl-4 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-16 not-first:before:h-px not-first:before:bg-line active:bg-sunken">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
                  <Icono nombre="book" tamano={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body">{r.nombre}</p>
                  <p className="text-subheadline text-fg-secondary">{rinde(r)}</p>
                </div>
                <Icono nombre="chevron-right" tamano={16} className="text-fg-tertiary" />
              </Link>
            ))}
          </Lista>
          {gestiona ? (
            <div className="px-4 lg:hidden">
              <Boton href="/recetas/nueva" estilo="tintado" completo icono="plus">
                Nueva receta
              </Boton>
            </div>
          ) : null}

          <div className="hidden overflow-hidden rounded-lg bg-surface lg:block">
            <table className="w-full text-left text-subheadline">
              <thead className="text-footnote text-fg-secondary">
                <tr className="border-b border-line">
                  <th className="py-2.5 pl-4 font-normal">Receta</th>
                  <th className="font-normal">Rinde</th>
                  <th className="text-right font-normal">Insumos</th>
                  {gestiona ? (
                    <>
                      <th className="text-right font-normal">Costo por unidad</th>
                      <th className="text-right font-normal">Precio de venta</th>
                      <th className="pr-4 text-right font-normal">Margen</th>
                    </>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {recetas.map((r) => (
                  <tr key={r.id} className="relative border-b border-line last:border-0 hover:bg-sunken/50">
                    <td className="py-3 pl-4">
                      <Link href={`/recetas/${r.id}`} className="text-body after:absolute after:inset-0 hover:underline">
                        {r.nombre}
                      </Link>
                      {r.codigo ? <span className="ml-2 text-footnote text-fg-tertiary">{r.codigo}</span> : null}
                    </td>
                    <td className="text-fg-secondary">
                      {r.rendimientoUnidades} {r.unidadRendimiento}
                      {r.mermaPct ? ` · merma ${String(r.mermaPct).replace(".", ",")} %` : ""}
                    </td>
                    <td className="text-right tabular-nums">{r.cantidadInsumos}</td>
                    {gestiona ? (
                      <>
                        <td className="text-right tabular-nums">
                          {r.costoTeoricoUnidad !== null ? soles(r.costoTeoricoUnidad) : "—"}
                          {r.tienePreciosPendientes ? <span className="ml-1.5"><EtiquetaEstado tono="pendiente">Estimado</EtiquetaEstado></span> : null}
                        </td>
                        <td className="text-right tabular-nums">{r.precioVenta !== null ? soles(r.precioVenta) : "—"}</td>
                        <td className={cn("pr-4 text-right font-semibold tabular-nums", r.margenPct === null ? "" : r.margenPct < 30 ? "text-danger" : r.margenPct < 50 ? "text-warn" : "text-ok")}>
                          {r.margenPct !== null ? `${Math.round(r.margenPct)} %` : "—"}
                        </td>
                      </>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
