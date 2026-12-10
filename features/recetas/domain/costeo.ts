import { ErrorDominio, type Rol } from "@/shared/kernel";
import type { UnidadInsumo } from "@/features/almacen";
import type {
  CalculoProduccionDTO,
  CalculoProduccionInsumoDTO,
  OrdenProduccionDTO,
  RecetaDetalleDTO,
  RecetaInsumoDTO,
  RecetaResumenDTO,
} from "../api/tipos";

function redondear(valor: number, decimales = 2): number {
  const f = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * f) / f;
}

export function puedeVerCostos(rol: Rol): boolean {
  return rol === "DUENO" || rol === "SUPERVISOR";
}

export interface InsumoStockCosto {
  readonly id: string;
  readonly nombre: string;
  readonly unidad: UnidadInsumo;
  readonly stockActual: number;
  readonly costoPromedioUnitario: number | null;
  readonly lotesPrecioPendiente: number;
}

export interface IngredienteRecetaBase {
  readonly id: string;
  readonly insumoId: string;
  readonly cantidad: number;
}

export interface RecetaBase {
  readonly id: string;
  readonly nombre: string;
  readonly codigo: string | null;
  readonly descripcion: string | null;
  readonly rendimientoUnidades: number;
  readonly unidadRendimiento: string;
  readonly mermaPct: number;
  readonly precioVenta: number | null;
  readonly activa: boolean;
  readonly ingredientes: readonly IngredienteRecetaBase[];
}

export function construirDetalleRecetaConCostos(
  receta: RecetaBase,
  mapaInsumos: ReadonlyMap<string, InsumoStockCosto>,
  rol: Rol,
): RecetaDetalleDTO {
  const verCostos = puedeVerCostos(rol);
  const factorMerma = 1 + receta.mermaPct / 100;
  let costoTeoricoLoteRaw = 0;
  let tienePreciosPendientes = false;

  const ingredientes: RecetaInsumoDTO[] = receta.ingredientes.map((ing) => {
    const insumo = mapaInsumos.get(ing.insumoId);
    const costoUnitario = insumo?.costoPromedioUnitario ?? null;
    if (costoUnitario === null || (insumo?.lotesPrecioPendiente ?? 0) > 0) {
      tienePreciosPendientes = true;
    }

    const subtotal =
      costoUnitario !== null
        ? redondear(ing.cantidad * factorMerma * costoUnitario, 2)
        : null;
    if (subtotal !== null) {
      costoTeoricoLoteRaw += subtotal;
    }

    return {
      id: ing.id,
      insumoId: ing.insumoId,
      insumoNombre: insumo?.nombre ?? "Insumo",
      unidad: insumo?.unidad ?? "g",
      cantidad: ing.cantidad,
      stockActual: insumo?.stockActual ?? 0,
      costoUnitario: verCostos ? costoUnitario : null,
      costoSubtotal: verCostos ? subtotal : null,
    };
  });

  const costoTeoricoLote = redondear(costoTeoricoLoteRaw, 2);
  const costoTeoricoUnidad =
    receta.rendimientoUnidades > 0
      ? redondear(costoTeoricoLote / receta.rendimientoUnidades, 2)
      : costoTeoricoLote;

  const margenPct =
    receta.precioVenta !== null && receta.precioVenta > 0
      ? redondear(
          ((receta.precioVenta - costoTeoricoUnidad) / receta.precioVenta) * 100,
          1,
        )
      : null;

  return {
    id: receta.id,
    nombre: receta.nombre,
    codigo: receta.codigo,
    descripcion: receta.descripcion,
    rendimientoUnidades: receta.rendimientoUnidades,
    unidadRendimiento: receta.unidadRendimiento,
    mermaPct: receta.mermaPct,
    cantidadInsumos: ingredientes.length,
    costoTeoricoLote: verCostos ? costoTeoricoLote : null,
    costoTeoricoUnidad: verCostos ? costoTeoricoUnidad : null,
    precioVenta: verCostos ? receta.precioVenta : null,
    margenPct: verCostos ? margenPct : null,
    tienePreciosPendientes,
    activa: receta.activa,
    ingredientes,
  };
}

export function aResumenReceta(detalle: RecetaDetalleDTO): RecetaResumenDTO {
  return {
    id: detalle.id,
    nombre: detalle.nombre,
    codigo: detalle.codigo,
    descripcion: detalle.descripcion,
    rendimientoUnidades: detalle.rendimientoUnidades,
    unidadRendimiento: detalle.unidadRendimiento,
    mermaPct: detalle.mermaPct,
    cantidadInsumos: detalle.cantidadInsumos,
    costoTeoricoLote: detalle.costoTeoricoLote,
    costoTeoricoUnidad: detalle.costoTeoricoUnidad,
    precioVenta: detalle.precioVenta,
    margenPct: detalle.margenPct,
    tienePreciosPendientes: detalle.tienePreciosPendientes,
    activa: detalle.activa,
  };
}

/**
 * Calcula los insumos requeridos para "producir N" unidades frente al stock actual.
 */
export function calcularPlanProduccion(params: {
  readonly receta: RecetaBase;
  readonly cantidadAProducir: number;
  readonly mapaInsumos: ReadonlyMap<string, InsumoStockCosto>;
  readonly rol: Rol;
}): CalculoProduccionDTO {
  const { receta, cantidadAProducir, mapaInsumos, rol } = params;
  if (!Number.isInteger(cantidadAProducir) || cantidadAProducir <= 0) {
    throw ErrorDominio.validacion(
      "La cantidad a producir debe ser un entero positivo.",
    );
  }
  if (receta.rendimientoUnidades <= 0) {
    throw ErrorDominio.reglaNegocio(
      "El rendimiento de la receta debe ser mayor a cero.",
    );
  }

  const verCostos = puedeVerCostos(rol);
  const factorEscala =
    (cantidadAProducir / receta.rendimientoUnidades) *
    (1 + receta.mermaPct / 100);

  let costoTeoricoTotalRaw = 0;
  let tienePreciosPendientes = false;
  let puedeProducir = true;

  const insumos: CalculoProduccionInsumoDTO[] = receta.ingredientes.map((ing) => {
    const info = mapaInsumos.get(ing.insumoId);
    const cantidadNecesaria = Math.max(1, Math.ceil(ing.cantidad * factorEscala));
    const stockDisponible = info?.stockActual ?? 0;
    const faltante = Math.max(0, cantidadNecesaria - stockDisponible);
    const suficiente = faltante === 0;
    if (!suficiente) puedeProducir = false;

    const costoUnitario = info?.costoPromedioUnitario ?? null;
    if (costoUnitario === null || (info?.lotesPrecioPendiente ?? 0) > 0) {
      tienePreciosPendientes = true;
    }
    const subtotal =
      costoUnitario !== null
        ? redondear(cantidadNecesaria * costoUnitario, 2)
        : null;
    if (subtotal !== null) {
      costoTeoricoTotalRaw += subtotal;
    }

    return {
      insumoId: ing.insumoId,
      insumoNombre: info?.nombre ?? "Insumo",
      unidad: info?.unidad ?? "g",
      cantidadNecesaria,
      stockDisponible,
      faltante,
      suficiente,
      costoTeoricoSubtotal: verCostos ? subtotal : null,
    };
  });

  const costoTeoricoTotal = redondear(costoTeoricoTotalRaw, 2);
  const costoTeoricoUnitario = redondear(
    costoTeoricoTotal / cantidadAProducir,
    2,
  );

  return {
    recetaId: receta.id,
    recetaNombre: receta.nombre,
    cantidadAProducir,
    unidadRendimiento: receta.unidadRendimiento,
    puedeProducir,
    insumos,
    costoTeoricoTotal: verCostos ? costoTeoricoTotal : null,
    costoTeoricoUnitario: verCostos ? costoTeoricoUnitario : null,
    tienePreciosPendientes,
  };
}

export function calcularVariacionCostoPct(
  costoTeorico: number | null,
  costoReal: number | null,
): number | null {
  if (costoTeorico === null || costoReal === null || costoTeorico <= 0) {
    return null;
  }
  return redondear(((costoReal - costoTeorico) / costoTeorico) * 100, 1);
}

export function sanitizarOrdenPorRol(
  orden: OrdenProduccionDTO,
  rol: Rol,
): OrdenProduccionDTO {
  if (puedeVerCostos(rol)) return orden;
  return {
    ...orden,
    costoTeoricoTotal: null,
    costoRealTotal: null,
    costoRealUnitario: null,
    variacionCostoPct: null,
    consumos: orden.consumos.map((c) => ({
      ...c,
      costoUnitario: null,
      costoSubtotal: null,
    })),
  };
}
