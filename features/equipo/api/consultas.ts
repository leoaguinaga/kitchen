import "server-only";
import { requireSesion } from "@/shared/auth";
import { ErrorDominio } from "@/shared/kernel";
import { crearEquipoRepoPrisma } from "../infrastructure/equipo-repo-prisma";
import type { AreaDTO, EquipoDTO, PerfilActualDTO, PersonaDTO } from "./tipos";

export async function obtenerPerfilActual(): Promise<PerfilActualDTO> {
  const ctx = await requireSesion({ permitirPrimerIngreso: true });
  const repo = crearEquipoRepoPrisma(ctx.empresaId);
  const perfil = await repo.obtenerPerfil(ctx.usuarioId);
  if (!perfil) {
    throw ErrorDominio.noEncontrado("No se encontró el perfil del usuario actual.");
  }
  return perfil;
}

export async function listarPersonas(): Promise<PersonaDTO[]> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const repo = crearEquipoRepoPrisma(ctx.empresaId);
  return repo.listarPersonas();
}

export async function obtenerPersonaPorId(
  personaId: string,
): Promise<PersonaDTO | null> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const repo = crearEquipoRepoPrisma(ctx.empresaId);
  return repo.obtenerPersona(personaId);
}

export async function listarAreas(): Promise<AreaDTO[]> {
  const ctx = await requireSesion();
  const repo = crearEquipoRepoPrisma(ctx.empresaId);
  return repo.listarAreas();
}

export async function listarEquipos(filtros?: {
  areaId?: string;
  soloActivos?: boolean;
}): Promise<EquipoDTO[]> {
  const ctx = await requireSesion();
  const repo = crearEquipoRepoPrisma(ctx.empresaId);
  return repo.listarEquipos(filtros);
}
