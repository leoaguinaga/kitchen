import { ErrorDominio } from "@/shared/kernel";
import type { UnidadInsumo } from "../api/tipos";

export function obtenerPresentacion(unidad: UnidadInsumo): {
  readonly factor: number;
  readonly unidadPresentacion: "kg" | "L" | "u";
} {
  if (unidad === "g") return { factor: 1000, unidadPresentacion: "kg" };
  if (unidad === "ml") return { factor: 1000, unidadPresentacion: "L" };
  return { factor: 1, unidadPresentacion: "u" };
}

export function redondear(valor: number, decimales = 2): number {
  const f = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * f) / f;
}

export function calcularPrecioUnitario(
  precioTotal: number,
  cantidadInicial: number,
): number {
  if (!Number.isFinite(precioTotal) || precioTotal < 0) {
    throw ErrorDominio.validacion("El precio total debe ser un monto válido.");
  }
  if (!Number.isInteger(cantidadInicial) || cantidadInicial <= 0) {
    throw ErrorDominio.validacion("La cantidad ingresada debe ser mayor a cero.");
  }
  return redondear(precioTotal / cantidadInicial, 6);
}

export function aPrecioPresentacion(
  precioUnitario: number | null,
  unidad: UnidadInsumo,
): number | null {
  if (precioUnitario === null) return null;
  const { factor } = obtenerPresentacion(unidad);
  return redondear(precioUnitario * factor, 2);
}

export interface LoteConCosto {
  readonly cantidadDisponible: number;
  readonly precioUnitario: number | null;
  readonly precioPendiente: boolean;
}

/**
 * Costo promedio ponderado del stock actual: Σ(cantidad × precio) / Σ cantidad.
 * Excluye lotes con precio pendiente hasta que administración los complete.
 */
export function calcularCostoPromedioPonderado(
  lotes: readonly LoteConCosto[],
): number | null {
  let totalCantidad = 0;
  let totalValor = 0;

  for (const lote of lotes) {
    if (
      lote.cantidadDisponible > 0 &&
      !lote.precioPendiente &&
      lote.precioUnitario !== null
    ) {
      totalCantidad += lote.cantidadDisponible;
      totalValor += lote.cantidadDisponible * lote.precioUnitario;
    }
  }

  if (totalCantidad <= 0) return null;
  return redondear(totalValor / totalCantidad, 6);
}

export function calcularUltimoPrecioYVariacion(
  lotesOrdenadosRecientes: readonly {
    readonly precioUnitario: number | null;
    readonly precioPendiente: boolean;
  }[],
): { readonly ultimoUnitario: number | null; readonly variacionPct: number | null } {
  const conPrecio = lotesOrdenadosRecientes.filter(
    (l) => !l.precioPendiente && l.precioUnitario !== null,
  );
  if (conPrecio.length === 0) {
    return { ultimoUnitario: null, variacionPct: null };
  }

  const ultimo = conPrecio[0].precioUnitario!;
  if (conPrecio.length < 2) {
    return { ultimoUnitario: ultimo, variacionPct: null };
  }

  const anterior = conPrecio[1].precioUnitario!;
  if (anterior <= 0) {
    return { ultimoUnitario: ultimo, variacionPct: null };
  }

  const variacionPct = redondear(((ultimo - anterior) / anterior) * 100, 1);
  return { ultimoUnitario: ultimo, variacionPct };
}
