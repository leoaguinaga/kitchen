import "server-only";
import {
  listarEquiposActivosEmpresa,
  listarPersonasActivasEmpresa,
} from "@/features/equipo";
import { requireSesion } from "@/shared/auth";
import { relojSistema } from "@/shared/kernel";
import { sincronizarTareasDeHoy } from "../application/casos-de-uso";
import { fechaLimaISO } from "../domain/tareas";
import {
  crearRegistrosRepoPrisma,
  verificacionPublicaRepoPrisma,
} from "../infrastructure/registros-repo-prisma";
import type {
  ContextoFormularioTareaDTO,
  EvidenciaGaleriaDTO,
  FiltrosRegistros,
  PanelDuenoDTO,
  PlantillaDetalleDTO,
  PlantillaResumenDTO,
  RegistroDetalleDTO,
  RegistroResumenDTO,
  ResumenHoyOperarioDTO,
  VerificacionPublicaDTO,
} from "./tipos";

export async function listarPlantillas(): Promise<PlantillaResumenDTO[]> {
  const ctx = await requireSesion();
  const repo = crearRegistrosRepoPrisma(ctx.empresaId);
  return repo.listarPlantillas();
}

export async function obtenerPlantillaPorId(
  plantillaId: string,
): Promise<PlantillaDetalleDTO | null> {
  const ctx = await requireSesion();
  const repo = crearRegistrosRepoPrisma(ctx.empresaId);
  return repo.obtenerPlantilla(plantillaId);
}

export async function obtenerTareasHoy(): Promise<ResumenHoyOperarioDTO> {
  const ctx = await requireSesion();
  const repo = crearRegistrosRepoPrisma(ctx.empresaId);
  return sincronizarTareasDeHoy(ctx, { repo, reloj: relojSistema });
}

export async function obtenerContextoFormularioTarea(params: {
  readonly tareaId?: string;
  readonly plantillaId?: string;
}): Promise<ContextoFormularioTareaDTO | null> {
  const ctx = await requireSesion();
  const repo = crearRegistrosRepoPrisma(ctx.empresaId);

  const tarea = params.tareaId ? await repo.obtenerTarea(params.tareaId) : null;
  const plantillaId = tarea?.plantillaId ?? params.plantillaId;
  if (!plantillaId) return null;

  const [plantilla, equipoInfo, personas, equipos] = await Promise.all([
    repo.obtenerPlantilla(plantillaId),
    tarea?.equipoId ? repo.obtenerEquipoRango(tarea.equipoId) : Promise.resolve(null),
    listarPersonasActivasEmpresa(ctx),
    listarEquiposActivosEmpresa(ctx),
  ]);

  if (!plantilla) return null;

  const equiposFiltrados =
    plantilla.categoria === "TEMPERATURAS"
      ? equipos.filter((e) => e.tipo !== "HORNO")
      : equipos;

  const equiposMapeados = equiposFiltrados.map((e) => ({
    id: e.id,
    nombre: e.nombre,
    areaId: e.areaId,
    areaNombre: e.areaNombre,
    tMin: e.tMin,
    tMax: e.tMax,
  }));

  const equiposObjetivo = tarea?.equipoId
    ? equiposMapeados.filter((e) => e.id === tarea.equipoId)
    : tarea?.areaId
      ? equiposMapeados.filter((e) => e.areaId === tarea.areaId)
      : equiposMapeados;

  return {
    tarea,
    plantilla,
    equipo: equipoInfo
      ? {
          id: equipoInfo.id,
          nombre: equipoInfo.nombre,
          areaNombre: equipoInfo.areaNombre,
          tMin: equipoInfo.rango.tMin,
          tMax: equipoInfo.rango.tMax,
        }
      : null,
    personasActivas: personas.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      dni: p.dni,
    })),
    equiposActivos: equiposMapeados,
    equiposObjetivo,
  };
}

export async function obtenerPanelDueno(fecha?: string): Promise<PanelDuenoDTO> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const repo = crearRegistrosRepoPrisma(ctx.empresaId);

  // Asegura tareas del día actualizadas antes de calcular el cumplimiento
  await sincronizarTareasDeHoy(ctx, { repo, reloj: relojSistema });
  const fechaObjetivo = fecha ?? fechaLimaISO(relojSistema.ahora());
  return repo.obtenerPanelDueno(fechaObjetivo);
}

export async function listarRegistros(
  filtros?: FiltrosRegistros,
): Promise<RegistroResumenDTO[]> {
  const ctx = await requireSesion();
  const repo = crearRegistrosRepoPrisma(ctx.empresaId);
  return repo.listarRegistros(filtros);
}

export async function obtenerDetalleRegistro(
  registroId: string,
): Promise<RegistroDetalleDTO | null> {
  const ctx = await requireSesion();
  const repo = crearRegistrosRepoPrisma(ctx.empresaId);
  return repo.obtenerDetalleRegistro(registroId);
}

export async function listarGaleriaEvidencias(filtros?: {
  readonly desde?: string;
  readonly hasta?: string;
  readonly plantillaId?: string;
  readonly soloFueraDeRango?: boolean;
}): Promise<EvidenciaGaleriaDTO[]> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const repo = crearRegistrosRepoPrisma(ctx.empresaId);
  return repo.listarGaleriaEvidencias(filtros);
}

/** Consulta pública (sin sesión) para verificar un registro por código o QR (E1-29). */
export async function verificarRegistroPublico(
  codigoVerificacion: string,
): Promise<VerificacionPublicaDTO | null> {
  return verificacionPublicaRepoPrisma.buscarPorCodigo(codigoVerificacion);
}
