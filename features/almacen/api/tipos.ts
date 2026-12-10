export const UNIDADES_INSUMO = ["g", "ml", "u"] as const;
export type UnidadInsumo = (typeof UNIDADES_INSUMO)[number];

export type TipoMovimientoAlmacen =
  | "INGRESO"
  | "SALIDA"
  | "PRODUCCION"
  | "AJUSTE";

export type EstadoAjusteInventario = "PENDIENTE" | "APROBADO" | "RECHAZADO";

export interface ProveedorDTO {
  readonly id: string;
  readonly nombre: string;
  readonly ruc: string | null;
  readonly telefono: string | null;
  readonly activo: boolean;
}

export interface InsumoResumenDTO {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: string | null;
  readonly unidad: UnidadInsumo;
  readonly stockActual: number;
  readonly stockMinimo: number;
  readonly bajoStock: boolean;
  readonly lotesActivos: number;
  readonly lotesPrecioPendiente: number;
  readonly proximoVencimiento: string | null;
  readonly porVencer: boolean;
  /** Costo promedio ponderado por unidad base (S/ por g, ml o u). */
  readonly costoPromedioUnitario: number | null;
  /** Costo promedio en unidad legible (por kg si es g, por L si es ml, por u si es u). */
  readonly costoPromedioPresentacion: number | null;
  readonly unidadPresentacion: "kg" | "L" | "u";
  /** Último precio de ingreso en unidad legible (kg/L/u). */
  readonly ultimoPrecioPresentacion: number | null;
  /** Variación % entre el último ingreso con precio y el anterior. */
  readonly variacionPrecioPct: number | null;
  readonly activo: boolean;
}

export interface LoteDTO {
  readonly id: string;
  readonly insumoId: string;
  readonly insumoNombre: string;
  readonly unidad: UnidadInsumo;
  readonly codigoLote: string;
  readonly proveedorId: string | null;
  readonly proveedorNombre: string | null;
  readonly comprobante: string | null;
  readonly cantidadInicial: number;
  readonly cantidadDisponible: number;
  readonly fechaVencimiento: string | null;
  readonly precioTotal: number | null;
  readonly precioUnitario: number | null;
  readonly precioPresentacion: number | null;
  readonly moneda: string;
  readonly precioPendiente: boolean;
  readonly registroRecepcionId: string | null;
  readonly creadoEn: string;
}

export interface InsumoDetalleDTO extends InsumoResumenDTO {
  readonly lotes: readonly LoteDTO[];
  readonly historialPrecios: readonly {
    readonly loteId: string;
    readonly codigoLote: string;
    readonly fecha: string;
    readonly proveedorNombre: string | null;
    readonly comprobante: string | null;
    readonly cantidadInicial: number;
    readonly precioTotal: number;
    readonly precioPresentacion: number;
    readonly moneda: string;
  }[];
}

export interface MovimientoKardexDTO {
  readonly id: string;
  readonly insumoId: string;
  readonly insumoNombre: string;
  readonly unidad: UnidadInsumo;
  readonly loteId: string | null;
  readonly codigoLote: string | null;
  readonly tipo: TipoMovimientoAlmacen;
  /** Positivo para ingresos/ajustes positivos; negativo para salidas/consumos. */
  readonly cantidad: number;
  readonly saldoDespues: number;
  readonly costoUnitario: number | null;
  readonly costoTotal: number | null;
  readonly motivo: string | null;
  readonly referencia: string | null;
  readonly usuarioNombre: string;
  readonly creadoEn: string;
}

export interface AjusteInventarioDTO {
  readonly id: string;
  readonly insumoId: string;
  readonly insumoNombre: string;
  readonly unidad: UnidadInsumo;
  readonly stockSistema: number;
  readonly stockFisico: number;
  readonly diferencia: number;
  readonly porcentajeDiferencia: number;
  readonly requiereVistoBueno: boolean;
  readonly estado: EstadoAjusteInventario;
  readonly motivo: string;
  readonly solicitadoPorNombre: string;
  readonly vistoBuenoPorNombre: string | null;
  readonly vistoBuenoEn: string | null;
  readonly comentarioVistoBueno: string | null;
  readonly creadoEn: string;
}

export interface ConsumoLoteDTO {
  readonly loteId: string;
  readonly codigoLote: string;
  readonly cantidadConsumida: number;
  readonly costoUnitario: number | null;
  readonly costoSubtotal: number | null;
  readonly precioPendiente: boolean;
}

export interface CrearInsumoInput {
  readonly nombre: string;
  readonly categoria?: string;
  readonly unidad: UnidadInsumo;
  readonly stockMinimo?: number;
}

export interface ActualizarInsumoInput {
  readonly insumoId: string;
  readonly nombre: string;
  readonly categoria?: string;
  readonly stockMinimo: number;
  readonly activo?: boolean;
}

export interface RegistrarIngresoInput {
  readonly insumoId: string;
  readonly codigoLote: string;
  readonly cantidad: number;
  readonly fechaVencimiento?: string;
  readonly proveedorId?: string;
  readonly proveedorNombre?: string;
  readonly proveedorRuc?: string;
  readonly comprobante?: string;
  readonly precioTotal?: number;
  readonly precioPendiente?: boolean;
  readonly registroRecepcionId?: string;
}

export interface CompletarPrecioLoteInput {
  readonly loteId: string;
  readonly precioTotal: number;
  readonly comprobante?: string;
}

export interface RegistrarSalidaInput {
  readonly insumoId: string;
  readonly cantidad: number;
  readonly motivo: string;
  readonly referencia?: string;
}

export interface ResultadoSalidaFefoDTO {
  readonly insumoId: string;
  readonly cantidadConsumida: number;
  readonly costoRealTotal: number;
  readonly tienePrecioPendiente: boolean;
  readonly consumos: readonly ConsumoLoteDTO[];
}

export interface SolicitarAjusteInventarioInput {
  readonly insumoId: string;
  readonly stockFisicoContado: number;
  readonly motivo: string;
}

export interface ResolverAjusteInventarioInput {
  readonly ajusteId: string;
  readonly decision: "APROBADO" | "RECHAZADO";
  readonly comentario?: string;
}

export interface FiltrosKardex {
  readonly insumoId?: string;
  readonly tipo?: TipoMovimientoAlmacen;
  readonly desde?: string;
  readonly hasta?: string;
}
