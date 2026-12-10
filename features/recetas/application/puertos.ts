import type {
  InsumoResumenDTO,
  ResultadoConsumoProduccion,
} from "@/features/almacen";
import type { Ctx } from "@/shared/kernel";
import type { GuardarRecetaInput, OrdenProduccionDTO } from "../api/tipos";
import type { RecetaBase } from "../domain/costeo";

export interface PuertoAlmacenParaRecetas {
  obtenerInsumosConCostos(ctx: Ctx): Promise<InsumoResumenDTO[]>;
  consumirInsumosParaProduccion(
    ctx: Ctx,
    items: readonly { readonly insumoId: string; readonly cantidad: number }[],
    referencia: string,
    motivo: string,
  ): Promise<ResultadoConsumoProduccion>;
}

export interface RecetasRepositorio {
  listarRecetasBase(soloActivas?: boolean): Promise<RecetaBase[]>;
  obtenerRecetaBase(recetaId: string): Promise<RecetaBase | null>;
  guardarReceta(input: GuardarRecetaInput): Promise<RecetaBase>;

  crearOrdenProduccion(datos: {
    readonly codigo: string;
    readonly recetaId: string;
    readonly usuarioId: string;
    readonly cantidadProducida: number;
    readonly costoTeoricoTotal: number;
    readonly costoRealTotal: number;
    readonly tienePreciosPendientes: boolean;
    readonly notas: string | null;
    readonly confirmadaEn: Date;
    readonly consumos: readonly {
      readonly insumoId: string;
      readonly loteId: string;
      readonly codigoLote: string;
      readonly cantidadConsumida: number;
      readonly costoUnitario: number | null;
      readonly costoSubtotal: number | null;
    }[];
  }): Promise<OrdenProduccionDTO>;

  listarOrdenesProduccion(): Promise<OrdenProduccionDTO[]>;
  obtenerOrdenProduccion(ordenId: string): Promise<OrdenProduccionDTO | null>;
}
