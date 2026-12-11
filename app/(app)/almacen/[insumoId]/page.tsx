import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { listarKardex, listarProveedores, obtenerDetalleInsumo } from "@/features/almacen";
import { cantidad, dia, estadoInsumo, num, ordenFefo, presentacion, soles } from "@/features/almacen/ui/formato";
import { GraficoPrecios } from "@/features/almacen/ui/grafico-precios";
import { RegistrarIngreso } from "@/features/almacen/ui/registrar-ingreso";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion, Boton, EtiquetaEstado, Indicador, Lista, cn } from "@/shared/ui";

export const metadata: Metadata = { title: "Insumo" };

/** W4 · Insumo: stock, costo promedio, historial de precios y lotes en stock. En el celular, la versión resumida. */
export default function Pagina({ params }: PageProps<"/almacen/[insumoId]">) {
  return (
    <>
      <div className="lg:hidden">
        <BarraNavegacion atras={{ href: "/almacen", etiqueta: "Almacén" }} />
      </div>
      <Suspense fallback={<div className="mx-4 h-96 animate-pulse rounded-lg bg-surface lg:mx-0" />}>
        <Contenido params={params} />
      </Suspense>
    </>
  );
}

const fecha28 = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" });

async function Contenido({ params }: Pick<PageProps<"/almacen/[insumoId]">, "params">) {
  const { insumoId } = await params;
  const [sesion, insumo] = await Promise.all([requireSesion(), obtenerDetalleInsumo(insumoId)]);
  if (!insumo) notFound();
  const gestiona = sesion.rol !== "OPERARIO";
  const hace28 = fecha28.format(new Date(new Date().getTime() - 28 * 86_400_000));
  const [kardex, proveedores] = await Promise.all([gestiona ? listarKardex({ insumoId, desde: hace28 }) : Promise.resolve([]), listarProveedores()]);

  const u = presentacion(insumo.unidad);
  const estado = estadoInsumo(insumo);
  const consumido = kardex.filter((m) => m.tipo === "SALIDA" || m.tipo === "PRODUCCION").reduce((s, m) => s + Math.abs(m.cantidad), 0);
  const porSemana = consumido / 4;
  const semanas = porSemana > 0 ? Math.floor(insumo.stockActual / porSemana) : null;
  const enStock = ordenFefo(insumo.lotes.filter((l) => l.cantidadDisponible > 0));
  const variacion = insumo.variacionPrecioPct;
  const historial = insumo.historialPrecios;
  const ultimo = historial.at(-1) ?? null;

  return (
    <main className="flex flex-col gap-4 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-3 px-4 pt-1 lg:px-0">
        <div className="flex flex-col gap-1.5">
          <nav aria-label="Ruta" className="hidden items-center gap-1 text-footnote text-fg-secondary lg:flex">
            <Link href="/almacen" className="hover:text-fg">
              Almacén
            </Link>
            {insumo.categoria ? <span>› {insumo.categoria}</span> : null}
          </nav>
          <h1 className="text-large-title">{insumo.nombre}</h1>
          <div className="flex flex-wrap gap-1.5">
            <EtiquetaEstado tono={estado.tono}>{estado.texto === "Normal" ? "Stock normal" : estado.texto}</EtiquetaEstado>
            <EtiquetaEstado tono="neutral">Mínimo {cantidad(insumo.stockMinimo, insumo.unidad)}</EtiquetaEstado>
            {insumo.lotesPrecioPendiente > 0 ? <EtiquetaEstado tono="pendiente">{insumo.lotesPrecioPendiente} sin precio</EtiquetaEstado> : null}
          </div>
        </div>
        <div className="hidden gap-2 lg:flex">
          {gestiona ? (
            <Boton href={`/almacen/${insumo.id}/kardex`} tamano="mediano" estilo="gris">
              Ver kardex
            </Boton>
          ) : null}
          <RegistrarIngreso
            insumos={[{ id: insumo.id, nombre: insumo.nombre, unidad: insumo.unidad, ultimoPrecioPresentacion: insumo.ultimoPrecioPresentacion }]}
            proveedores={proveedores.filter((p) => p.activo).map((p) => p.nombre)}
            insumoInicial={insumo.id}
          />
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 px-4 lg:grid-cols-4 lg:gap-4 lg:px-0">
        <Indicador etiqueta="Stock" valor={cantidad(insumo.stockActual, insumo.unidad)} detalle={`${enStock.length} ${enStock.length === 1 ? "lote" : "lotes"}`} />
        {gestiona ? (
          <>
            <Indicador etiqueta="Costo promedio" valor={insumo.costoPromedioPresentacion !== null ? soles(insumo.costoPromedioPresentacion) : "—"} detalle={`por ${u} · usado en recetas`} />
            <Indicador
              etiqueta="Último precio"
              valor={insumo.ultimoPrecioPresentacion !== null ? soles(insumo.ultimoPrecioPresentacion) : "—"}
              detalle={
                <span className={cn(variacion !== null && variacion > 0 ? "text-warn" : variacion !== null && variacion < 0 ? "text-ok" : "")}>
                  por {u}
                  {ultimo ? ` · ${dia(ultimo.fecha)}` : ""}
                  {variacion !== null && variacion !== 0 ? ` · ${variacion > 0 ? "+" : "−"}${Math.abs(Math.round(variacion))} %` : ""}
                </span>
              }
            />
            <Indicador
              etiqueta="Consumo"
              valor={porSemana > 0 ? cantidad(Math.round(porSemana), insumo.unidad) : "—"}
              detalle={porSemana > 0 ? `por semana${semanas !== null ? ` · alcanza ${semanas === 1 ? "1 semana" : `${semanas} semanas`}` : ""}` : "sin salidas en 4 semanas"}
            />
          </>
        ) : (
          <Indicador etiqueta="Vence primero" valor={enStock[0]?.fechaVencimiento ? dia(enStock[0].fechaVencimiento) : "—"} detalle={enStock[0] ? `lote ${enStock[0].codigoLote}` : undefined} />
        )}
      </div>

      {gestiona ? (
        <div className="grid grid-cols-1 items-start gap-4 px-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:px-0">
          <section className="rounded-lg bg-surface p-5">
            <GraficoPrecios
              unidad={u}
              puntos={historial.map((h) => ({ fecha: h.fecha, precio: h.precioPresentacion, lote: h.codigoLote, proveedor: h.proveedorNombre }))}
            />
          </section>
          <section className="flex flex-col gap-3 rounded-lg bg-surface p-5">
            <h2 className="text-headline">Cómo se calcula el costo</h2>
            <Explicacion titulo="Promedio ponderado" valor={insumo.costoPromedioPresentacion !== null ? `${soles(insumo.costoPromedioPresentacion)} / ${u}` : "—"}>
              {enStock.filter((l) => l.precioPresentacion !== null).length > 0
                ? `(${enStock
                    .filter((l) => l.precioPresentacion !== null)
                    .map((l) => `${cantidad(l.cantidadDisponible, insumo.unidad, false)} × ${num(l.precioPresentacion!, 2)}`)
                    .join(" + ")}) ÷ ${cantidad(enStock.filter((l) => l.precioPresentacion !== null).reduce((s, l) => s + l.cantidadDisponible, 0), insumo.unidad, false)}. `
                : ""}
              Se usa en la ficha de receta y el valor del inventario.
            </Explicacion>
            <Explicacion titulo="Real por orden" valor="según lotes usados">
              Cada producción descuenta lotes del que vence primero y guarda el precio de cada uno: el costo real de ese día.
            </Explicacion>
            <Explicacion titulo="Último precio" valor={insumo.ultimoPrecioPresentacion !== null ? `${soles(insumo.ultimoPrecioPresentacion)} / ${u}` : "—"}>
              Referencia para compras.
            </Explicacion>
          </section>
        </div>
      ) : null}

      <section className="flex flex-col gap-2 lg:overflow-hidden lg:rounded-lg lg:bg-surface">
        <h2 className="px-4 text-title-3 lg:pt-4 lg:text-headline">Lotes en stock</h2>
        {enStock.length === 0 ? (
          <p className="px-4 pb-4 text-subheadline text-fg-secondary">No hay lotes con stock.</p>
        ) : (
          <>
            <Lista className="mx-4 lg:hidden">
              {enStock.map((l, n) => (
                <div key={l.id} className="relative flex min-h-[64px] items-center justify-between gap-3 px-4 py-2.5 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-line">
                  <div className="min-w-0">
                    <p className="text-body">
                      Lote {l.codigoLote} {n === 0 ? <EtiquetaEstado tono="pendiente">Usar primero</EtiquetaEstado> : null}
                    </p>
                    <p className="text-subheadline text-fg-secondary">
                      {l.fechaVencimiento ? `Vence ${dia(l.fechaVencimiento)}` : "Sin vencimiento"} · {l.proveedorNombre ?? "Sin proveedor"}
                    </p>
                  </div>
                  <span className="text-body tabular-nums">{cantidad(l.cantidadDisponible, l.unidad)}</span>
                </div>
              ))}
            </Lista>
            <table className="hidden w-full text-left text-subheadline lg:table">
              <thead className="text-footnote text-fg-secondary">
                <tr className="border-b border-line">
                  <th className="py-2.5 pl-4 font-normal">Lote</th>
                  <th className="font-normal">Ingreso</th>
                  <th className="font-normal">Proveedor</th>
                  <th className="text-right font-normal">Ingresó</th>
                  <th className="text-right font-normal">Saldo</th>
                  {gestiona ? <th className="text-right font-normal">Precio / {u}</th> : null}
                  <th className="pl-6 font-normal">Vence</th>
                  <th className="pr-4 font-normal">Estado</th>
                </tr>
              </thead>
              <tbody>
                {enStock.map((l, n) => (
                  <tr key={l.id} className="border-b border-line last:border-0">
                    <td className="py-3 pl-4 font-semibold">{l.codigoLote}</td>
                    <td className="text-fg-secondary">{dia(l.creadoEn)}</td>
                    <td>{l.proveedorNombre ?? "—"}</td>
                    <td className="text-right text-fg-secondary tabular-nums">{cantidad(l.cantidadInicial, l.unidad)}</td>
                    <td className="text-right font-semibold tabular-nums">{cantidad(l.cantidadDisponible, l.unidad)}</td>
                    {gestiona ? <td className="text-right tabular-nums">{l.precioPendiente ? <span className="text-warn">Pendiente</span> : l.precioPresentacion !== null ? soles(l.precioPresentacion) : "—"}</td> : null}
                    <td className="pl-6">{l.fechaVencimiento ? dia(l.fechaVencimiento) : "—"}</td>
                    <td className="pr-4">{n === 0 ? <EtiquetaEstado tono="pendiente">Usar primero</EtiquetaEstado> : <EtiquetaEstado tono="neutral">En stock</EtiquetaEstado>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>

      <div className="flex flex-col gap-2 px-4 lg:hidden">
        <Boton href={`/almacen/salida?insumo=${insumo.id}`} estilo="tintado" completo>
          Registrar salida
        </Boton>
        {gestiona ? (
          <Boton href={`/almacen/${insumo.id}/kardex`} estilo="simple" completo>
            Ver kardex
          </Boton>
        ) : null}
      </div>
    </main>
  );
}

function Explicacion({ titulo, valor, children }: { titulo: string; valor: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-md bg-sunken p-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-subheadline-strong">{titulo}</span>
        <span className="text-subheadline-strong text-brand tabular-nums">{valor}</span>
      </div>
      <p className="text-footnote text-fg-secondary">{children}</p>
    </div>
  );
}
