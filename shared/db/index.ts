import "server-only";

export { crearAdaptadorPrisma, esHostNeon } from "./adaptador";
export {
  extraerContextoRedDeHeaders,
  obtenerContextoRed,
  registrarAuditoria,
} from "./auditoria";
export type {
  ClienteAuditoria,
  ContextoRed,
  EntradaAuditoria,
} from "./auditoria";
export {
  aplicarAislamientoEmpresa,
  crearExtensionEmpresa,
  dbEmpresa,
} from "./empresa";
export type { DbEmpresa } from "./empresa";
export { crearPrismaClient, getPrisma, prisma } from "./prisma";
export {
  CategoriaPlantilla,
  EstadoAjusteInventario,
  EstadoRegistro,
  EstadoTarea,
  EstadoVistoBueno,
  FrecuenciaPlantilla,
  Prisma,
  PrismaClient,
  Rol,
  TipoEquipo,
  TipoEvidencia,
  TipoFirma,
  TipoMovimientoAlmacen,
  UnidadInsumo,
} from "./generated/client";
export type {
  AccionCorrectiva,
  Account,
  AjusteInventario,
  Area,
  Auditoria,
  ConsumoProduccion,
  Empresa,
  Equipo,
  Evidencia,
  Expediente,
  Firma,
  Insumo,
  Lote,
  MovimientoAlmacen,
  OrdenProduccion,
  Plantilla,
  Proveedor,
  Receta,
  RecetaInsumo,
  Registro,
  Session,
  Tarea,
  User,
  Verification,
} from "./generated/client";
