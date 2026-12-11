import Link from "next/link";
import { Fragment } from "react";
import { EtiquetaEstado, Icono, Lista, cn } from "@/shared/ui";
import type { InsumoResumenDTO, LoteDTO } from "../api/tipos";
import {
  cantidad,
  dia,
  diaSemana,
  estadoInsumo,
  ordenFefo,
  textoVence,
} from "./formato";

const separador =
  "relative not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-line";

/** M21 · "Usar primero": lotes que vencen en los próximos 7 días, el más urgente arriba. */
export function UsarPrimero({ lotes }: { lotes: LoteDTO[] }) {
  if (lotes.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between px-4">
        <h2 className="text-title-3">Usar primero</h2>
        <span className="text-subheadline text-fg-secondary">vence antes</span>
      </div>
      <Lista className="mx-4">
        {ordenFefo(lotes).map((l) => {
          const v = textoVence(l.fechaVencimiento!);
          return (
            <Link
              key={l.id}
              href={`/almacen/${l.insumoId}`}
              className={cn(
                separador,
                "flex min-h-[64px] items-center justify-between gap-3 px-4 py-2.5 active:bg-sunken",
              )}
            >
              <div className="min-w-0">
                <p className="truncate text-body">{l.insumoNombre}</p>
                <p className="text-subheadline text-fg-secondary">
                  Lote {l.codigoLote} ·{" "}
                  {cantidad(l.cantidadDisponible, l.unidad)}
                </p>
              </div>
              <EtiquetaEstado
                tono={v.tono === "neutral" ? "pendiente" : v.tono}
              >
                {v.texto}
              </EtiquetaEstado>
            </Link>
          );
        })}
      </Lista>
    </section>
  );
}

/** M21 · Lista de insumos: stock, lotes y mínimo; en rojo si está bajo el mínimo. */
export function ListaInsumosMovil({
  insumos,
}: {
  insumos: InsumoResumenDTO[];
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between px-4">
        <h2 className="text-title-3">Insumos</h2>
        <span className="text-subheadline text-fg-secondary tabular-nums">
          {insumos.length}
        </span>
      </div>
      {insumos.length === 0 ? (
        <p className="mx-4 rounded-lg bg-surface p-4 text-subheadline text-fg-secondary">
          No hay insumos con este filtro.
        </p>
      ) : (
        <Lista className="mx-4">
          {insumos.map((i) => (
            <Link
              key={i.id}
              href={`/almacen/${i.id}`}
              className={cn(
                separador,
                "flex min-h-[64px] items-center gap-3 py-2.5 pr-3 pl-4 active:bg-sunken",
              )}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-body">{i.nombre}</p>
                <p
                  className={cn(
                    "text-subheadline",
                    i.bajoStock ? "text-danger" : "text-fg-secondary",
                  )}
                >
                  {i.lotesActivos} {i.lotesActivos === 1 ? "lote" : "lotes"} ·
                  mínimo {cantidad(i.stockMinimo, i.unidad)}
                  {i.lotesPrecioPendiente > 0 ? (
                    <span className="text-warn"> · precio pendiente</span>
                  ) : null}
                </p>
              </div>
              <span className="text-body text-fg-secondary tabular-nums">
                {cantidad(i.stockActual, i.unidad)}
              </span>
              <Icono
                nombre="chevron-right"
                tamano={16}
                className="text-fg-tertiary"
              />
            </Link>
          ))}
        </Lista>
      )}
    </section>
  );
}

/** W3 · Tabla de insumos. Los que vencen pronto se abren para mostrar sus lotes en orden de uso. */
export function TablaInsumos({
  insumos,
  lotesPorInsumo,
}: {
  insumos: InsumoResumenDTO[];
  lotesPorInsumo: Map<string, LoteDTO[]>;
}) {
  if (insumos.length === 0)
    return (
      <p className="px-4 py-10 text-center text-subheadline text-fg-secondary">
        No hay insumos con este filtro.
      </p>
    );
  return (
    <table className="w-full text-left text-subheadline">
      <thead className="text-footnote text-fg-secondary">
        <tr className="border-b border-line">
          <th className="py-2.5 pl-4 font-normal">Insumo</th>
          <th className="font-normal">Categoría</th>
          <th className="text-right font-normal">Stock</th>
          <th className="text-right font-normal">Mínimo</th>
          <th className="text-right font-normal">Lotes</th>
          <th className="pl-6 font-normal">Vence primero</th>
          <th className="pr-4 font-normal">Estado</th>
        </tr>
      </thead>
      <tbody>
        {insumos.map((i) => {
          const estado = estadoInsumo(i);
          const lotes = lotesPorInsumo.get(i.id);
          const vence = i.proximoVencimiento
            ? textoVence(i.proximoVencimiento)
            : null;
          return (
            <Fragment key={i.id}>
              <tr
                className={cn(
                  "relative border-line hover:bg-sunken/50",
                  !lotes?.length && "border-b last:border-0",
                )}
              >
                <td className="py-3 pl-4">
                  <Link
                    href={`/almacen/${i.id}`}
                    className="text-body after:absolute after:inset-0 hover:underline"
                  >
                    {i.nombre}
                  </Link>
                </td>
                <td className="text-fg-secondary">{i.categoria ?? "—"}</td>
                <td
                  className={cn(
                    "text-right font-semibold tabular-nums",
                    i.bajoStock && "text-danger",
                  )}
                >
                  {cantidad(i.stockActual, i.unidad)}
                </td>
                <td className="text-right text-fg-secondary tabular-nums">
                  {cantidad(i.stockMinimo, i.unidad)}
                </td>
                <td className="text-right text-fg-secondary tabular-nums">
                  {i.lotesActivos}
                </td>
                <td
                  className={cn(
                    "pl-6",
                    vence && vence.tono !== "neutral" ? "text-warn" : "",
                  )}
                >
                  {i.proximoVencimiento
                    ? i.porVencer
                      ? diaSemana(i.proximoVencimiento)
                      : dia(i.proximoVencimiento)
                    : "—"}
                </td>
                <td className="pr-4">
                  <EtiquetaEstado tono={estado.tono}>
                    {estado.texto}
                  </EtiquetaEstado>
                </td>
              </tr>
              {lotes && lotes.length > 0 ? (
                <LotesAbiertos lotes={lotes} />
              ) : null}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

function LotesAbiertos({ lotes }: { lotes: LoteDTO[] }) {
  return (
    <tr className="border-b border-line">
      <td colSpan={7} className="px-4 pb-3">
        <p className="flex items-center gap-1.5 pb-2 pl-9 text-footnote text-fg-secondary">
          <Icono nombre="clock" tamano={13} />
          Lotes · se consumen primero los que vencen antes
        </p>
        <ul className="ml-9 flex flex-col gap-1.5">
          {ordenFefo(lotes).map((l, n) => (
            <li
              key={l.id}
              className="flex items-center gap-3 rounded-md bg-sunken px-3.5 py-2.5"
            >
              <span className="font-semibold">{l.codigoLote}</span>
              <span className="flex-1 text-fg-secondary">
                {l.proveedorNombre ?? "Sin proveedor"} · recibido{" "}
                {dia(l.creadoEn)}
              </span>
              <span className="font-semibold tabular-nums">
                {cantidad(l.cantidadDisponible, l.unidad)}
              </span>
              <span
                className={cn(
                  "w-36 text-right",
                  n === 0 ? "text-warn" : "text-fg-secondary",
                )}
              >
                {l.fechaVencimiento
                  ? `Vence ${diaSemana(l.fechaVencimiento)}`
                  : "Sin vencimiento"}
              </span>
              <span className="w-28 text-right">
                {n === 0 ? (
                  <EtiquetaEstado tono="pendiente">Usar primero</EtiquetaEstado>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </td>
    </tr>
  );
}
