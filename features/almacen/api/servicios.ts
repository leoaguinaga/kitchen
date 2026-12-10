import "server-only";
import { Prisma, prisma } from "@/shared/db";
import { ErrorDominio, type Ctx } from "@/shared/kernel";
import { redondear } from "../domain/costos";
import { planificarConsumoFEFO } from "../domain/fefo";
import { crearAlmacenRepoPrisma } from "../infrastructure/almacen-repo-prisma";
import type { ConsumoLoteDTO, InsumoResumenDTO } from "./tipos";

export interface ConsumoProduccionPorInsumo {
  readonly insumoId: string;
  readonly insumoNombre: string;
  readonly consumos: readonly ConsumoLoteDTO[];
  readonly costoRealSubtotal: number;
  readonly tienePrecioPendiente: boolean;
}

export interface ResultadoConsumoProduccion {
  readonly detalle: readonly ConsumoProduccionPorInsumo[];
  readonly costoRealTotal: number;
  readonly tienePrecioPendiente: boolean;
}

/**
 * Servicio público para `features/recetas`: consulta stock y costo promedio ponderado
 * de insumos sin exponer los repositorios internos de almacén.
 */
export async function obtenerInsumosConCostos(
  ctx: Ctx,
): Promise<InsumoResumenDTO[]> {
  const repo = crearAlmacenRepoPrisma(ctx.empresaId);
  return repo.listarInsumos({ soloActivos: false });
}

/**
 * Servicio público para `features/recetas` (E3-04):
 * Consume atómicamente múltiples insumos en orden FEFO dentro de una sola transacción,
 * registrando cada movimiento en el kardex con su costo unitario congelado por lote.
 */
export async function consumirInsumosParaProduccion(
  ctx: Ctx,
  items: readonly { readonly insumoId: string; readonly cantidad: number }[],
  referencia: string,
  motivo: string,
): Promise<ResultadoConsumoProduccion> {
  if (items.length === 0) {
    throw ErrorDominio.validacion("La producción no tiene insumos para consumir.");
  }

  return prisma.$transaction(async (tx) => {
    const detalle: ConsumoProduccionPorInsumo[] = [];
    let costoRealTotal = 0;
    let tienePrecioPendiente = false;

    for (const item of items) {
      if (item.cantidad <= 0) continue;

      const insumo = await tx.insumo.findUnique({
        where: { id: item.insumoId, empresaId: ctx.empresaId },
        select: { id: true, nombre: true },
      });
      if (!insumo) {
        throw ErrorDominio.noEncontrado(
          `Insumo ${item.insumoId} no encontrado en almacén.`,
        );
      }

      const lotes = await tx.lote.findMany({
        where: {
          empresaId: ctx.empresaId,
          insumoId: insumo.id,
          cantidadDisponible: { gt: 0 },
        },
        orderBy: [{ fechaVencimiento: "asc" }, { creadoEn: "asc" }],
      });

      const plan = planificarConsumoFEFO(
        lotes.map((l) => ({
          id: l.id,
          codigoLote: l.codigoLote,
          cantidadDisponible: l.cantidadDisponible,
          fechaVencimiento: l.fechaVencimiento,
          precioUnitario:
            l.precioUnitario !== null ? Number(l.precioUnitario) : null,
          precioPendiente: l.precioPendiente,
          creadoEn: l.creadoEn,
        })),
        item.cantidad,
        insumo.nombre,
      );

      let saldo = lotes.reduce((acc, l) => acc + l.cantidadDisponible, 0);

      for (const consumo of plan.consumos) {
        const updated = await tx.lote.updateMany({
          where: {
            id: consumo.loteId,
            empresaId: ctx.empresaId,
            cantidadDisponible: { gte: consumo.cantidadConsumida },
          },
          data: { cantidadDisponible: { decrement: consumo.cantidadConsumida } },
        });
        if (updated.count === 0) {
          throw new ErrorDominio(
            "STOCK_INSUFICIENTE",
            `Stock concurrente insuficiente en lote ${consumo.codigoLote} de ${insumo.nombre}.`,
          );
        }

        saldo -= consumo.cantidadConsumida;
        await tx.movimientoAlmacen.create({
          data: {
            empresaId: ctx.empresaId,
            insumoId: insumo.id,
            loteId: consumo.loteId,
            usuarioId: ctx.usuarioId,
            tipo: "PRODUCCION",
            cantidad: -consumo.cantidadConsumida,
            saldoDespues: saldo,
            costoUnitario:
              consumo.costoUnitario !== null
                ? new Prisma.Decimal(consumo.costoUnitario)
                : null,
            costoTotal:
              consumo.costoSubtotal !== null
                ? new Prisma.Decimal(consumo.costoSubtotal)
                : null,
            motivo,
            referencia,
          },
        });
      }

      costoRealTotal += plan.costoRealTotal;
      if (plan.tienePrecioPendiente) tienePrecioPendiente = true;

      detalle.push({
        insumoId: insumo.id,
        insumoNombre: insumo.nombre,
        consumos: plan.consumos,
        costoRealSubtotal: plan.costoRealTotal,
        tienePrecioPendiente: plan.tienePrecioPendiente,
      });
    }

    await tx.auditoria.create({
      data: {
        empresaId: ctx.empresaId,
        usuarioId: ctx.usuarioId,
        accion: "ALMACEN_CONSUMO_PRODUCCION",
        entidad: "OrdenProduccion",
        entidadId: referencia,
        detalle: {
          motivo,
          costoRealTotal: redondear(costoRealTotal, 2),
          insumosConsumidos: detalle.length,
        },
      },
    });

    return {
      detalle,
      costoRealTotal: redondear(costoRealTotal, 2),
      tienePrecioPendiente,
    };
  });
}
