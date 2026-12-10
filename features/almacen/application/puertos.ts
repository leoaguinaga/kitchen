import type {
  AjusteInventarioDTO,
  ConsumoLoteDTO,
  FiltrosKardex,
  InsumoDetalleDTO,
  InsumoResumenDTO,
  LoteDTO,
  MovimientoKardexDTO,
  ProveedorDTO,
  UnidadInsumo,
} from "../api/tipos";
import type { LoteParaFefo } from "../domain/fefo";

export interface InsumoBase {
  readonly id: string;
  readonly nombre: string;
  readonly unidad: UnidadInsumo;
  readonly activo: boolean;
}

export interface AlmacenRepositorio {
  listarInsumos(filtros?: { readonly soloActivos?: boolean }): Promise<InsumoResumenDTO[]>;
  obtenerDetalleInsumo(insumoId: string): Promise<InsumoDetalleDTO | null>;
  obtenerInsumoBase(insumoId: string): Promise<InsumoBase | null>;
  crearInsumo(datos: {
    readonly nombre: string;
    readonly categoria: string | null;
    readonly unidad: UnidadInsumo;
    readonly stockMinimo: number;
  }): Promise<InsumoResumenDTO>;
  actualizarInsumo(datos: {
    readonly insumoId: string;
    readonly nombre: string;
    readonly categoria: string | null;
    readonly stockMinimo: number;
    readonly activo?: boolean;
  }): Promise<InsumoResumenDTO>;

  listarProveedores(): Promise<ProveedorDTO[]>;
  asegurarProveedor(datos: {
    readonly proveedorId?: string;
    readonly nombre?: string;
    readonly ruc?: string | null;
  }): Promise<string | null>;

  listarLotesPrecioPendiente(): Promise<LoteDTO[]>;
  obtenerLote(loteId: string): Promise<LoteDTO | null>;
  listarLotesDisponiblesInsumo(insumoId: string): Promise<LoteParaFefo[]>;

  registrarIngresoConLote(datos: {
    readonly insumoId: string;
    readonly proveedorId: string | null;
    readonly registroRecepcionId: string | null;
    readonly codigoLote: string;
    readonly comprobante: string | null;
    readonly cantidad: number;
    readonly fechaVencimiento: Date | null;
    readonly precioTotal: number | null;
    readonly precioUnitario: number | null;
    readonly precioPendiente: boolean;
    readonly usuarioId: string;
  }): Promise<LoteDTO>;

  completarPrecioLote(datos: {
    readonly loteId: string;
    readonly precioTotal: number;
    readonly precioUnitario: number;
    readonly comprobante: string | null;
    readonly usuarioId: string;
  }): Promise<LoteDTO>;

  aplicarConsumosFefo(datos: {
    readonly insumoId: string;
    readonly tipo: "SALIDA" | "PRODUCCION";
    readonly consumos: readonly ConsumoLoteDTO[];
    readonly motivo: string;
    readonly referencia: string | null;
    readonly usuarioId: string;
  }): Promise<void>;

  listarKardex(filtros?: FiltrosKardex): Promise<MovimientoKardexDTO[]>;

  listarAjustes(filtros?: { readonly soloPendientes?: boolean }): Promise<AjusteInventarioDTO[]>;
  obtenerAjuste(ajusteId: string): Promise<AjusteInventarioDTO | null>;
  crearAjuste(datos: {
    readonly insumoId: string;
    readonly usuarioId: string;
    readonly stockSistema: number;
    readonly stockFisico: number;
    readonly diferencia: number;
    readonly porcentajeDiferencia: number;
    readonly requiereVistoBueno: boolean;
    readonly aplicarInmediatamente: boolean;
    readonly motivo: string;
    readonly ahora: Date;
  }): Promise<AjusteInventarioDTO>;
  resolverAjuste(datos: {
    readonly ajusteId: string;
    readonly decision: "APROBADO" | "RECHAZADO";
    readonly comentario: string | null;
    readonly usuarioId: string;
    readonly ahora: Date;
  }): Promise<AjusteInventarioDTO>;
}
