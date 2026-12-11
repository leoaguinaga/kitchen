export type EstadoTarea = "PENDIENTE" | "VENCIDA" | "HECHA";

export type EstadoRegistro = "FIRMADO" | "REEMPLAZADO";

export type EstadoVistoBueno =
  | "NO_APLICA"
  | "PENDIENTE"
  | "APROBADO"
  | "OBSERVADO";

export type CategoriaPlantilla =
  | "TEMPERATURAS"
  | "RECEPCION"
  | "LIMPIEZA"
  | "HIGIENE_PERSONAL"
  | "COCCION_PCC"
  | "OTRO";

export type TipoCampoPlantilla =
  | "numero"
  | "verificacion"
  | "opcion"
  | "texto"
  | "fecha"
  | "foto"
  | "persona_checklist"
  | "equipos_temperatura";

export interface CampoPlantillaDTO {
  readonly clave: string;
  readonly etiqueta: string;
  readonly tipo: TipoCampoPlantilla;
  readonly requerido: boolean;
  readonly ayuda?: string;
  readonly unidad?: string;
  readonly min?: number;
  readonly max?: number;
  readonly opciones?: readonly string[];
  readonly multilinea?: boolean;
  /** En checklists de higiene por persona, ítems evaluados por cada operario. */
  readonly items?: readonly { readonly clave: string; readonly etiqueta: string }[];
  /** Si el campo dispara "fuera de rango" cuando la verificación es "no". */
  readonly critico?: boolean;
}

export interface PlantillaResumenDTO {
  readonly id: string;
  readonly codigo: string;
  readonly nombre: string;
  readonly descripcion: string;
  readonly norma: string | null;
  readonly bloqueadaPorNorma: boolean;
  readonly version: number;
  readonly categoria: CategoriaPlantilla;
  readonly icono: string;
  readonly frecuencia: "DIARIA" | "POR_TURNO" | "SEMANAL" | "A_DEMANDA";
  readonly horarios: readonly string[];
  readonly fotoObligatoria: boolean;
  readonly activa: boolean;
}

export interface PlantillaDetalleDTO extends PlantillaResumenDTO {
  readonly campos: readonly CampoPlantillaDTO[];
}

export interface TareaHoyDTO {
  readonly id: string;
  readonly plantillaId: string;
  readonly plantillaCodigo: string;
  readonly plantillaNombre: string;
  readonly plantillaVersion: number;
  readonly categoria: CategoriaPlantilla;
  readonly titulo: string;
  readonly subtitulo: string;
  readonly icono: string;
  readonly areaId: string | null;
  readonly areaNombre: string | null;
  readonly equipoId: string | null;
  readonly equipoNombre: string | null;
  readonly horaProgramada: string;
  readonly venceEn: string;
  readonly estado: EstadoTarea;
  readonly registroId: string | null;
  readonly fueraDeRango: boolean;
}

export interface ResumenHoyOperarioDTO {
  readonly fecha: string;
  readonly total: number;
  readonly hechas: number;
  readonly pendientes: number;
  readonly vencidas: number;
  readonly tareas: readonly TareaHoyDTO[];
}

export interface ContextoFormularioTareaDTO {
  readonly tarea: TareaHoyDTO | null;
  readonly plantilla: PlantillaDetalleDTO;
  readonly equipo: {
    readonly id: string;
    readonly nombre: string;
    readonly areaNombre: string;
    readonly tMin: number;
    readonly tMax: number;
  } | null;
  readonly personasActivas: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly dni: string | null;
  }[];
  readonly equiposActivos: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly areaId: string;
    readonly areaNombre: string;
    readonly tMin: number;
    readonly tMax: number;
  }[];
  /** Equipos incluidos en la ronda de esta tarea (p. ej. cámaras del área en TEMPERATURAS). */
  readonly equiposObjetivo: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly areaId: string;
    readonly areaNombre: string;
    readonly tMin: number;
    readonly tMax: number;
  }[];
}

export interface EvidenciaDTO {
  readonly id: string;
  readonly tipo: "REGISTRO" | "ACCION_CORRECTIVA";
  readonly storagePath: string;
  readonly urlLectura: string;
  readonly contentType: string;
  readonly tamanoBytes: number;
  readonly sha256: string;
  readonly tomadaEn: string;
}

export interface EvidenciaGaleriaDTO extends EvidenciaDTO {
  readonly registroId: string;
  readonly plantillaNombre: string;
  readonly tituloRegistro: string;
  readonly firmanteNombre: string;
  readonly fueraDeRango: boolean;
}

export interface AccionCorrectivaDTO {
  readonly id: string;
  readonly descripcion: string;
  readonly medidaInmediata: string | null;
  readonly estadoVistoBueno: Exclude<EstadoVistoBueno, "NO_APLICA">;
  readonly vistoBuenoPorNombre: string | null;
  readonly vistoBuenoEn: string | null;
  readonly vistoBuenoComentario: string | null;
  readonly evidencias: readonly EvidenciaDTO[];
}

export interface FirmaDTO {
  readonly id: string;
  readonly tipo: "OPERARIO" | "CORRECCION" | "VISTO_BUENO";
  readonly usuarioId: string;
  readonly usuarioNombre: string;
  readonly usuarioRol: string;
  readonly firmadoEn: string;
  readonly hash: string;
  readonly dispositivo: string | null;
}

export interface RegistroResumenDTO {
  readonly id: string;
  readonly codigoVerificacion: string;
  readonly plantillaId: string;
  readonly plantillaCodigo: string;
  readonly plantillaNombre: string;
  readonly plantillaVersion: number;
  readonly categoria: CategoriaPlantilla;
  readonly titulo: string;
  readonly areaNombre: string | null;
  readonly equipoNombre: string | null;
  readonly estado: EstadoRegistro;
  readonly version: number;
  readonly fueraDeRango: boolean;
  readonly tieneAccionCorrectiva: boolean;
  readonly vistoBuenoEstado: EstadoVistoBueno;
  readonly firmanteNombre: string;
  readonly firmadoEn: string;
  readonly cantidadEvidencias: number;
}

export interface VersionRegistroDTO {
  readonly id: string;
  readonly version: number;
  readonly estado: EstadoRegistro;
  readonly motivoCorreccion: string | null;
  readonly firmanteNombre: string;
  readonly firmadoEn: string;
  readonly hash: string;
}

export interface RegistroDetalleDTO extends RegistroResumenDTO {
  readonly valores: Record<string, unknown>;
  readonly campos: readonly CampoPlantillaDTO[];
  readonly motivoCorreccion: string | null;
  readonly reemplazaAId: string | null;
  readonly evidencias: readonly EvidenciaDTO[];
  readonly accionCorrectiva: AccionCorrectivaDTO | null;
  readonly firmas: readonly FirmaDTO[];
  readonly versiones: readonly VersionRegistroDTO[];
}

export interface PanelDuenoDTO {
  readonly fecha: string;
  readonly cumplimientoPct: number;
  readonly tareasHechas: number;
  readonly tareasTotal: number;
  readonly tareasVencidas: number;
  readonly fueraDeRangoHoy: number;
  readonly pendientesVistoBueno: number;
  readonly alertas: readonly {
    readonly id: string;
    readonly tipo: "VENCIDA" | "FUERA_DE_RANGO" | "VISTO_BUENO_PENDIENTE";
    readonly titulo: string;
    readonly subtitulo: string;
    readonly hora: string;
    readonly href: string;
  }[];
  readonly ultimasEvidencias: readonly EvidenciaGaleriaDTO[];
  readonly registrosRecientes: readonly RegistroResumenDTO[];
}

export interface FiltrosRegistros {
  readonly desde?: string;
  readonly hasta?: string;
  readonly plantillaId?: string;
  readonly categoria?: CategoriaPlantilla;
  readonly soloFueraDeRango?: boolean;
  readonly soloPendientesVistoBueno?: boolean;
  readonly incluirReemplazados?: boolean;
  readonly busqueda?: string;
}

export interface SolicitarUrlSubidaInput {
  readonly contentType: "image/jpeg" | "image/webp" | "image/png";
  readonly tamanoBytes: number;
  readonly tipo: "REGISTRO" | "ACCION_CORRECTIVA";
}

export interface UrlSubidaEvidenciaDTO {
  readonly evidenciaId: string;
  readonly uploadUrl: string;
  readonly storagePath: string;
  readonly expiraEn: string;
}

export interface ConfirmarEvidenciaInput {
  readonly evidenciaId: string;
  readonly storagePath: string;
  readonly sha256: string;
  readonly contentType: "image/jpeg" | "image/webp" | "image/png";
  readonly tamanoBytes: number;
  readonly tipo: "REGISTRO" | "ACCION_CORRECTIVA";
  readonly tomadaEn?: string;
}

export interface FirmarRegistroInput {
  readonly tareaId?: string;
  readonly plantillaId: string;
  readonly plantillaVersion: number;
  readonly areaId?: string;
  readonly equipoId?: string;
  readonly valores: Record<string, unknown>;
  readonly evidenciasIds: readonly string[];
  readonly accionCorrectiva?: {
    readonly descripcion: string;
    readonly medidaInmediata?: string;
    readonly evidenciasIds: readonly string[];
  };
  readonly pin: string;
  readonly dispositivo?: string;
}

export interface CorregirRegistroInput {
  readonly registroOriginalId: string;
  readonly motivo: string;
  readonly valores: Record<string, unknown>;
  readonly evidenciasIds: readonly string[];
  readonly accionCorrectiva?: {
    readonly descripcion: string;
    readonly medidaInmediata?: string;
    readonly evidenciasIds: readonly string[];
  };
  readonly pin: string;
  readonly dispositivo?: string;
}

export interface DarVistoBuenoInput {
  readonly registroId: string;
  readonly decision: "APROBADO" | "OBSERVADO";
  readonly comentario?: string;
  readonly pin: string;
  readonly dispositivo?: string;
}

export interface RegistroFirmadoResultadoDTO {
  readonly registroId: string;
  readonly codigoVerificacion: string;
  readonly version: number;
  readonly hash: string;
  readonly firmadoEn: string;
  readonly fueraDeRango: boolean;
}

export interface GenerarExpedienteInput {
  readonly desde: string;
  readonly hasta: string;
  readonly plantillasIds?: readonly string[];
}

export interface ExpedienteDTO {
  readonly id: string;
  readonly urlDescarga: string;
  readonly totalRegistros: number;
  readonly rangoDesde: string;
  readonly rangoHasta: string;
  readonly generadoEn: string;
}

export interface VerificacionPublicaDTO {
  readonly valido: boolean;
  readonly codigoVerificacion: string;
  readonly empresaNombre: string;
  readonly empresaRuc: string | null;
  /** DNI o carné del dueño, solo para empresas sin RUC. */
  readonly empresaDocumento: string | null;
  readonly plantillaCodigo: string;
  readonly plantillaNombre: string;
  readonly plantillaNorma: string | null;
  readonly version: number;
  readonly estado: EstadoRegistro;
  readonly fueraDeRango: boolean;
  readonly firmanteNombre: string;
  readonly firmadoEn: string;
  readonly hash: string;
  readonly reemplazadoPorCodigo: string | null;
}
