import type { UnidadInsumo } from "@/features/almacen";

export interface RecetaInsumoDTO {
  readonly id: string;
  readonly insumoId: string;
  readonly insumoNombre: string;
  readonly unidad: UnidadInsumo;
  readonly cantidad: number;
  readonly stockActual: number;
  /** `null` para rol OPERARIO o si no hay precio conocido. */
  readonly costoUnitario: number | null;
  /** `null` para rol OPERARIO o si no hay precio conocido. */
  readonly costoSubtotal: number | null;
}

export interface RecetaResumenDTO {
  readonly id: string;
  readonly nombre: string;
  readonly codigo: string | null;
  readonly descripcion: string | null;
  readonly rendimientoUnidades: number;
  readonly unidadRendimiento: string;
  readonly mermaPct: number;
  readonly cantidadInsumos: number;
  /** `null` para rol OPERARIO. */
  readonly costoTeoricoLote: number | null;
  /** `null` para rol OPERARIO. */
  readonly costoTeoricoUnidad: number | null;
  /** `null` para rol OPERARIO. */
  readonly precioVenta: number | null;
  /** `null` para rol OPERARIO. */
  readonly margenPct: number | null;
  readonly tienePreciosPendientes: boolean;
  readonly activa: boolean;
}

export interface RecetaDetalleDTO extends RecetaResumenDTO {
  readonly ingredientes: readonly RecetaInsumoDTO[];
}

export interface CalculoProduccionInsumoDTO {
  readonly insumoId: string;
  readonly insumoNombre: string;
  readonly unidad: UnidadInsumo;
  readonly cantidadNecesaria: number;
  readonly stockDisponible: number;
  readonly faltante: number;
  readonly suficiente: boolean;
  /** `null` para rol OPERARIO. */
  readonly costoTeoricoSubtotal: number | null;
}

export interface CalculoProduccionDTO {
  readonly recetaId: string;
  readonly recetaNombre: string;
  readonly cantidadAProducir: number;
  readonly unidadRendimiento: string;
  readonly puedeProducir: boolean;
  readonly insumos: readonly CalculoProduccionInsumoDTO[];
  /** `null` para rol OPERARIO. */
  readonly costoTeoricoTotal: number | null;
  /** `null` para rol OPERARIO. */
  readonly costoTeoricoUnitario: number | null;
  readonly tienePreciosPendientes: boolean;
}

export interface ConsumoOrdenProduccionDTO {
  readonly id: string;
  readonly insumoId: string;
  readonly insumoNombre: string;
  readonly unidad: UnidadInsumo;
  readonly loteId: string;
  readonly codigoLote: string;
  readonly cantidadConsumida: number;
  /** `null` para rol OPERARIO. */
  readonly costoUnitario: number | null;
  /** `null` para rol OPERARIO. */
  readonly costoSubtotal: number | null;
}

export interface OrdenProduccionDTO {
  readonly id: string;
  readonly codigo: string;
  readonly recetaId: string;
  readonly recetaNombre: string;
  readonly cantidadProducida: number;
  readonly unidadRendimiento: string;
  /** `null` para rol OPERARIO. */
  readonly costoTeoricoTotal: number | null;
  /** `null` para rol OPERARIO. */
  readonly costoRealTotal: number | null;
  /** `null` para rol OPERARIO. */
  readonly costoRealUnitario: number | null;
  /** Variación % entre costo real y teórico. `null` para rol OPERARIO. */
  readonly variacionCostoPct: number | null;
  readonly tienePreciosPendientes: boolean;
  readonly notas: string | null;
  readonly operarioNombre: string;
  readonly confirmadaEn: string;
  readonly consumos: readonly ConsumoOrdenProduccionDTO[];
}

export interface GuardarRecetaInput {
  readonly recetaId?: string;
  readonly nombre: string;
  readonly codigo?: string;
  readonly descripcion?: string;
  readonly rendimientoUnidades: number;
  readonly unidadRendimiento: string;
  readonly mermaPct?: number;
  readonly precioVenta?: number | null;
  readonly activa?: boolean;
  readonly ingredientes: readonly {
    readonly insumoId: string;
    readonly cantidad: number;
  }[];
}

export interface ConfirmarProduccionInput {
  readonly recetaId: string;
  readonly cantidadAProducir: number;
  readonly notas?: string;
}
