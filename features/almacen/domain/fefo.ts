import { ErrorDominio } from "@/shared/kernel";
import type { ConsumoLoteDTO } from "../api/tipos";
import { redondear } from "./costos";

export interface LoteParaFefo {
  readonly id: string;
  readonly codigoLote: string;
  readonly cantidadDisponible: number;
  readonly fechaVencimiento: Date | null;
  readonly precioUnitario: number | null;
  readonly precioPendiente: boolean;
  readonly creadoEn: Date;
}

export interface PlanConsumoFefo {
  readonly consumos: readonly ConsumoLoteDTO[];
  readonly costoRealTotal: number;
  readonly tienePrecioPendiente: boolean;
}

/**
 * Selecciona lotes en orden estricto FEFO (primero en vencer, primero en salir),
 * usando FIFO (`creadoEn`) como desempate y dejando al final los lotes sin vencimiento.
 */
export function planificarConsumoFEFO(
  lotes: readonly LoteParaFefo[],
  cantidadNecesaria: number,
  nombreInsumo = "insumo",
): PlanConsumoFefo {
  if (!Number.isInteger(cantidadNecesaria) || cantidadNecesaria <= 0) {
    throw ErrorDominio.validacion("La cantidad a consumir debe ser un entero positivo.");
  }

  const disponibles = lotes
    .filter((l) => l.cantidadDisponible > 0)
    .sort((a, b) => {
      if (a.fechaVencimiento && b.fechaVencimiento) {
        const diff = a.fechaVencimiento.getTime() - b.fechaVencimiento.getTime();
        if (diff !== 0) return diff;
      } else if (a.fechaVencimiento && !b.fechaVencimiento) {
        return -1;
      } else if (!a.fechaVencimiento && b.fechaVencimiento) {
        return 1;
      }
      return a.creadoEn.getTime() - b.creadoEn.getTime();
    });

  const stockTotal = disponibles.reduce(
    (acc, l) => acc + l.cantidadDisponible,
    0,
  );
  if (stockTotal < cantidadNecesaria) {
    throw new ErrorDominio(
      "STOCK_INSUFICIENTE",
      `Stock insuficiente de ${nombreInsumo}: necesitas ${cantidadNecesaria} y hay ${stockTotal}.`,
      {
        insumo: nombreInsumo,
        requerido: cantidadNecesaria,
        disponible: stockTotal,
        faltante: cantidadNecesaria - stockTotal,
      },
    );
  }

  let restante = cantidadNecesaria;
  let costoRealTotal = 0;
  let tienePrecioPendiente = false;
  const consumos: ConsumoLoteDTO[] = [];

  for (const lote of disponibles) {
    if (restante <= 0) break;
    const tomar = Math.min(lote.cantidadDisponible, restante);
    restante -= tomar;

    const sinPrecio = lote.precioPendiente || lote.precioUnitario === null;
    if (sinPrecio) {
      tienePrecioPendiente = true;
    }

    const costoSubtotal = sinPrecio
      ? null
      : redondear(tomar * lote.precioUnitario!, 2);
    if (costoSubtotal !== null) {
      costoRealTotal += costoSubtotal;
    }

    consumos.push({
      loteId: lote.id,
      codigoLote: lote.codigoLote,
      cantidadConsumida: tomar,
      costoUnitario: sinPrecio ? null : lote.precioUnitario,
      costoSubtotal,
      precioPendiente: sinPrecio,
    });
  }

  return {
    consumos,
    costoRealTotal: redondear(costoRealTotal, 2),
    tienePrecioPendiente,
  };
}
