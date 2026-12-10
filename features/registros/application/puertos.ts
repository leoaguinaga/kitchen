import type { Ctx } from "@/shared/kernel";
import type {
  ConfirmarEvidenciaInput,
  EvidenciaDTO,
  EvidenciaGaleriaDTO,
  FiltrosRegistros,
  PanelDuenoDTO,
  PlantillaDetalleDTO,
  PlantillaResumenDTO,
  RegistroDetalleDTO,
  RegistroResumenDTO,
  TareaHoyDTO,
  VerificacionPublicaDTO,
} from "../api/tipos";
import type { RangoEquipo } from "../domain/evaluacion";
import type {
  AreaProgramable,
  EquipoProgramable,
  PlantillaProgramable,
  TareaProgramadaBlueprint,
} from "../domain/tareas";

export type VerificadorPin = (ctx: Ctx, pin: string) => Promise<void>;

export interface StorageEvidencias {
  crearUrlSubida(params: {
    readonly key: string;
    readonly contentType: string;
    readonly contentLength: number;
  }): Promise<{ readonly url: string; readonly expiraEn: Date }>;
  crearUrlLectura(key: string): Promise<string>;
}

export interface EvidenciaRegistrada {
  readonly id: string;
  readonly storagePath: string;
  readonly sha256: string;
  readonly tipo: "REGISTRO" | "ACCION_CORRECTIVA";
  readonly registroId: string | null;
}

export interface RegistroParaCorreccion {
  readonly id: string;
  readonly estado: "FIRMADO" | "REEMPLAZADO";
  readonly version: number;
  readonly plantillaId: string;
  readonly plantillaCodigo: string;
  readonly plantillaVersion: number;
  readonly areaId: string | null;
  readonly equipoId: string | null;
  readonly tareaId: string | null;
  readonly titulo: string;
}

export interface RegistroParaVistoBueno {
  readonly id: string;
  readonly estado: "FIRMADO" | "REEMPLAZADO";
  readonly codigoVerificacion: string;
  readonly accionCorrectivaId: string | null;
  readonly hashActual: string;
}

export interface RegistrosRepositorio {
  listarPlantillas(): Promise<PlantillaResumenDTO[]>;
  obtenerPlantilla(plantillaId: string): Promise<PlantillaDetalleDTO | null>;
  listarPlantillasProgramables(): Promise<PlantillaProgramable[]>;
  listarEquiposProgramables(): Promise<EquipoProgramable[]>;
  listarAreasProgramables(): Promise<AreaProgramable[]>;
  obtenerEquipoRango(equipoId: string): Promise<{
    readonly id: string;
    readonly nombre: string;
    readonly areaId: string;
    readonly areaNombre: string;
    readonly rango: RangoEquipo;
  } | null>;

  asegurarTareasDelDia(
    blueprints: readonly TareaProgramadaBlueprint[],
  ): Promise<void>;
  marcarTareasVencidas(ahora: Date): Promise<number>;
  listarTareasPorFecha(fecha: string): Promise<TareaHoyDTO[]>;
  obtenerTarea(tareaId: string): Promise<TareaHoyDTO | null>;

  guardarEvidenciaConfirmada(datos: {
    readonly id: string;
    readonly usuarioId: string;
    readonly tipo: ConfirmarEvidenciaInput["tipo"];
    readonly storagePath: string;
    readonly contentType: string;
    readonly tamanoBytes: number;
    readonly sha256: string;
    readonly tomadaEn: Date;
  }): Promise<Omit<EvidenciaDTO, "urlLectura">>;
  obtenerEvidenciasPorIds(ids: readonly string[]): Promise<EvidenciaRegistrada[]>;

  crearRegistroFirmado(datos: {
    readonly codigoVerificacion: string;
    readonly plantillaId: string;
    readonly plantillaVersion: number;
    readonly tareaId: string | null;
    readonly areaId: string | null;
    readonly equipoId: string | null;
    readonly titulo: string;
    readonly valores: Record<string, unknown>;
    readonly fueraDeRango: boolean;
    readonly evidenciasIds: readonly string[];
    readonly accionCorrectiva: {
      readonly descripcion: string;
      readonly medidaInmediata: string | null;
      readonly evidenciasIds: readonly string[];
    } | null;
    readonly usuarioId: string;
    readonly firmadoEn: Date;
    readonly hash: string;
    readonly dispositivo: string | null;
  }): Promise<{ readonly registroId: string }>;

  obtenerRegistroParaCorreccion(
    registroId: string,
  ): Promise<RegistroParaCorreccion | null>;

  crearCorreccionFirmada(datos: {
    readonly registroOriginalId: string;
    readonly nuevaVersion: number;
    readonly motivo: string;
    readonly codigoVerificacion: string;
    readonly plantillaId: string;
    readonly plantillaVersion: number;
    readonly tareaId: string | null;
    readonly areaId: string | null;
    readonly equipoId: string | null;
    readonly titulo: string;
    readonly valores: Record<string, unknown>;
    readonly fueraDeRango: boolean;
    readonly evidenciasIds: readonly string[];
    readonly accionCorrectiva: {
      readonly descripcion: string;
      readonly medidaInmediata: string | null;
      readonly evidenciasIds: readonly string[];
    } | null;
    readonly usuarioId: string;
    readonly firmadoEn: Date;
    readonly hash: string;
    readonly dispositivo: string | null;
  }): Promise<{ readonly registroId: string }>;

  obtenerRegistroParaVistoBueno(
    registroId: string,
  ): Promise<RegistroParaVistoBueno | null>;

  registrarVistoBueno(datos: {
    readonly registroId: string;
    readonly accionCorrectivaId: string;
    readonly decision: "APROBADO" | "OBSERVADO";
    readonly comentario: string | null;
    readonly usuarioId: string;
    readonly firmadoEn: Date;
    readonly hash: string;
    readonly dispositivo: string | null;
  }): Promise<void>;

  listarRegistros(filtros?: FiltrosRegistros): Promise<RegistroResumenDTO[]>;
  obtenerDetalleRegistro(registroId: string): Promise<RegistroDetalleDTO | null>;
  listarGaleriaEvidencias(filtros?: {
    readonly desde?: string;
    readonly hasta?: string;
    readonly plantillaId?: string;
    readonly soloFueraDeRango?: boolean;
  }): Promise<EvidenciaGaleriaDTO[]>;
  obtenerPanelDueno(fecha: string): Promise<PanelDuenoDTO>;
}

export interface VerificacionPublicaRepositorio {
  buscarPorCodigo(
    codigoVerificacion: string,
  ): Promise<VerificacionPublicaDTO | null>;
}
