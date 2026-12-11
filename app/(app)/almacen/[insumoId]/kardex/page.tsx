import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { listarKardex, obtenerDetalleInsumo } from "@/features/almacen";
import { AjusteInventario } from "@/features/almacen/ui/ajuste-inventario";
import { ExportarCsv } from "@/features/almacen/ui/exportar-csv";
import { cantidad, diaHora, factor, presentacion, soles, TIPO_MOVIMIENTO } from "@/features/almacen/ui/formato";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion, EtiquetaEstado, Indicador, Lista, cn } from "@/shared/ui";
import type { MovimientoKardexDTO } from "@/features/almacen";

export const metadata: Metadata = { title: "Kardex" };

/** W15 · Kardex de un insumo: cada entrada y salida con su lote, saldo y costo. Ajuste de inventario (W16). */
export default function Pagina({ params }: PageProps<"/almacen/[insumoId]/kardex">) {
  return (
    <Suspense fallback={<div className="mx-4 h-96 animate-pulse rounded-lg bg-surface lg:mx-0" />}>
      <Contenido params={params} />
    </Suspense>
  );
}

const mesLima = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit" });

/** "Producción", o el motivo de la salida (Merma, Vencido). */
function etiqueta(m: MovimientoKardexDTO) {
  if (m.tipo === "SALIDA" && m.motivo && ["Merma", "Vencido"].includes(m.motivo)) return { texto: m.motivo, tono: "alerta" as const };
  if (m.tipo === "SALIDA" && m.motivo === "Producción") return { texto: "Producción", tono: "info" as const };
  return TIPO_MOVIMIENTO[m.tipo];
}
/** Algunas referencias son ids internos (p. ej. el del registro de recepción): no le dicen nada a la persona. */
const esId = (r: string | null) => !!r && /^c[a-z0-9]{20,}$/.test(r);
function detalle(m: MovimientoKardexDTO) {
  const partes = [m.tipo === "SALIDA" && ["Producción", "Merma", "Vencido"].includes(m.motivo ?? "") ? null : m.motivo, esId(m.referencia) ? null : m.referencia].filter(Boolean);
  return partes.join(" · ") || "—";
}
const corto = (nombre: string) => {
  const [a, b] = nombre.split(" ");
  return b ? `${a} ${b[0]}.` : a;
};

async function Contenido({ params }: Pick<PageProps<"/almacen/[insumoId]/kardex">, "params">) {
  const { insumoId } = await params;
  const sesion = await requireSesion();
  if (sesion.rol === "OPERARIO") redirect(`/almacen/${insumoId}`);
  const [insumo, movimientos] = await Promise.all([obtenerDetalleInsumo(insumoId), listarKardex({ insumoId })]);
  if (!insumo) notFound();

  const u = presentacion(insumo.unidad);
  const mes = mesLima.format(new Date());
  const delMes = movimientos.filter((m) => mesLima.format(new Date(m.creadoEn)) === mes);
  const entradas = delMes.filter((m) => m.cantidad > 0);
  const salidas = delMes.filter((m) => m.cantidad < 0);
  const lotes = insumo.lotes.filter((l) => l.cantidadDisponible > 0).length;
  const costo = (m: MovimientoKardexDTO) => (m.costoUnitario !== null ? soles(m.costoUnitario * factor(m.unidad)) : "—");
  const ordenados = [...movimientos].sort((a, b) => (a.creadoEn < b.creadoEn ? 1 : -1));

  const csv = [
    ["Fecha", "Movimiento", "Detalle", "Lote", `Entra (${u})`, `Sale (${u})`, `Saldo (${u})`, `Costo unit. (S/ por ${u})`, "Registró"],
    ...ordenados.map((m) => [
      diaHora(m.creadoEn),
      etiqueta(m).texto,
      detalle(m),
      m.codigoLote ?? "",
      m.cantidad > 0 ? cantidad(m.cantidad, m.unidad, false) : "",
      m.cantidad < 0 ? cantidad(-m.cantidad, m.unidad, false) : "",
      cantidad(m.saldoDespues, m.unidad, false),
      m.costoUnitario !== null ? (m.costoUnitario * factor(m.unidad)).toFixed(2) : "",
      m.usuarioNombre,
    ]),
  ];

  return (
    <main className="flex flex-col gap-4 pb-8">
      <div className="lg:hidden">
        <BarraNavegacion atras={{ href: `/almacen/${insumo.id}`, etiqueta: insumo.nombre }} />
      </div>
      <header className="flex flex-wrap items-end justify-between gap-3 px-4 pt-1 lg:px-0">
        <div className="flex flex-col gap-1">
          <nav aria-label="Ruta" className="hidden items-center gap-1 text-footnote text-fg-secondary lg:flex">
            <Link href="/almacen" className="hover:text-fg">
              Almacén
            </Link>
            ›
            <Link href={`/almacen/${insumo.id}`} className="hover:text-fg">
              {insumo.nombre}
            </Link>
          </nav>
          <h1 className="text-large-title text-balance">Kardex · {insumo.nombre}</h1>
        </div>
        <div className="flex gap-2">
          <span className="hidden lg:inline-flex">
            <ExportarCsv nombre={`kardex-${insumo.nombre.toLowerCase().replace(/\s+/g, "-")}`} filas={csv} />
          </span>
          <AjusteInventario
            insumos={[{ id: insumo.id, nombre: insumo.nombre, unidad: insumo.unidad, stockActual: insumo.stockActual, costoPromedioUnitario: insumo.costoPromedioUnitario }]}
            insumoInicial={insumo.id}
            esDueno={sesion.rol === "DUENO"}
          />
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 px-4 lg:grid-cols-4 lg:gap-4 lg:px-0">
        <Indicador etiqueta="Saldo actual" valor={cantidad(insumo.stockActual, insumo.unidad)} detalle={`en ${lotes} ${lotes === 1 ? "lote" : "lotes"}`} />
        <Indicador
          etiqueta="Entradas del mes"
          valor={cantidad(entradas.reduce((s, m) => s + m.cantidad, 0), insumo.unidad)}
          detalle={`${entradas.length} ${entradas.length === 1 ? "movimiento" : "movimientos"}`}
        />
        <Indicador etiqueta="Salidas del mes" valor={cantidad(-salidas.reduce((s, m) => s + m.cantidad, 0), insumo.unidad)} detalle="producción y merma" />
        <Indicador etiqueta="Costo promedio" valor={insumo.costoPromedioPresentacion !== null ? soles(insumo.costoPromedioPresentacion) : "—"} detalle={`por ${u}`} />
      </div>

      {ordenados.length === 0 ? (
        <p className="mx-4 rounded-lg bg-surface p-6 text-center text-subheadline text-fg-secondary lg:mx-0">
          Todavía no hay movimientos. Aparecen al registrar ingresos, salidas, producción o ajustes.
        </p>
      ) : (
        <>
          <Lista className="mx-4 lg:hidden">
            {ordenados.map((m) => {
              const e = etiqueta(m);
              return (
                <div key={m.id} className="relative flex items-center gap-3 px-4 py-2.5 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-line">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <EtiquetaEstado tono={e.tono}>{e.texto}</EtiquetaEstado>
                      <span className="text-footnote text-fg-secondary">{diaHora(m.creadoEn)}</span>
                    </div>
                    <p className="truncate pt-0.5 text-subheadline">{detalle(m)}</p>
                    <p className="text-footnote text-fg-secondary">
                      {m.codigoLote ? `Lote ${m.codigoLote} · ` : ""}
                      {m.usuarioNombre}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={cn("text-body font-semibold tabular-nums", m.cantidad < 0 ? "" : "text-ok")}>
                      {m.cantidad > 0 ? "+" : "−"}
                      {cantidad(Math.abs(m.cantidad), m.unidad)}
                    </p>
                    <p className="text-footnote text-fg-secondary tabular-nums">saldo {cantidad(m.saldoDespues, m.unidad)}</p>
                  </div>
                </div>
              );
            })}
          </Lista>
          <div className="hidden overflow-hidden rounded-lg bg-surface lg:block">
            <table className="w-full text-left text-subheadline">
              <thead className="text-footnote text-fg-secondary">
                <tr className="border-b border-line">
                  <th className="py-2.5 pl-4 font-normal">Fecha</th>
                  <th className="font-normal">Movimiento</th>
                  <th className="font-normal">Detalle</th>
                  <th className="font-normal">Lote</th>
                  <th className="text-right font-normal">Entra ({u})</th>
                  <th className="text-right font-normal">Sale ({u})</th>
                  <th className="text-right font-normal">Saldo ({u})</th>
                  <th className="text-right font-normal">Costo unit.</th>
                  <th className="pr-4 pl-6 font-normal">Registró</th>
                </tr>
              </thead>
              <tbody>
                {ordenados.map((m) => {
                  const e = etiqueta(m);
                  return (
                    <tr key={m.id} className="border-b border-line last:border-0">
                      <td className="py-3 pl-4 whitespace-nowrap">{diaHora(m.creadoEn)}</td>
                      <td>
                        <EtiquetaEstado tono={e.tono}>{e.texto}</EtiquetaEstado>
                      </td>
                      <td className="max-w-72 pr-3">{detalle(m)}</td>
                      <td className="tabular-nums">{m.codigoLote ?? "—"}</td>
                      <td className="text-right tabular-nums">{m.cantidad > 0 ? cantidad(m.cantidad, m.unidad, false) : "—"}</td>
                      <td className="text-right tabular-nums">{m.cantidad < 0 ? cantidad(-m.cantidad, m.unidad, false) : "—"}</td>
                      <td className="text-right font-semibold tabular-nums">{cantidad(m.saldoDespues, m.unidad, false)}</td>
                      <td className="text-right tabular-nums">{costo(m)}</td>
                      <td className="pr-4 pl-6 whitespace-nowrap">{corto(m.usuarioNombre)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
