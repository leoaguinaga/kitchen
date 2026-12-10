import "server-only";
import { relojSistema, type Ctx } from "@/shared/kernel";
import { verificarPinUsuario } from "../application/casos-de-uso";
import { crearEquipoRepoPrisma } from "../infrastructure/equipo-repo-prisma";
import { pinHasherScrypt } from "../infrastructure/pin-hasher";
import type { EquipoDTO, PersonaDTO } from "./tipos";

/**
 * Servicio público entre features (servidor) para verificar el PIN de firma
 * del usuario en sesión aplicando las reglas de intentos y bloqueo.
 */
export async function verificarPinDeSesion(
  ctx: Ctx,
  pin: string,
): Promise<void> {
  await verificarPinUsuario(ctx, pin, {
    repo: crearEquipoRepoPrisma(ctx.empresaId),
    pinHasher: pinHasherScrypt,
    reloj: relojSistema,
  });
}

export async function listarEquiposActivosEmpresa(
  ctx: Ctx,
): Promise<EquipoDTO[]> {
  const repo = crearEquipoRepoPrisma(ctx.empresaId);
  return repo.listarEquipos({ soloActivos: true });
}

export async function listarPersonasActivasEmpresa(
  ctx: Ctx,
): Promise<PersonaDTO[]> {
  const repo = crearEquipoRepoPrisma(ctx.empresaId);
  const todas = await repo.listarPersonas();
  return todas.filter((p) => p.activo);
}
