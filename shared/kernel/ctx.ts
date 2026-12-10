import { ErrorDominio } from "./errores";

export const ROLES = ["DUENO", "SUPERVISOR", "OPERARIO"] as const;

export type Rol = (typeof ROLES)[number];

export interface Ctx {
  readonly empresaId: string;
  readonly usuarioId: string;
  readonly rol: Rol;
}

export function esRolValido(valor: unknown): valor is Rol {
  return typeof valor === "string" && (ROLES as readonly string[]).includes(valor);
}

export function tieneRol(ctx: Ctx, rolesPermitidos: readonly Rol[]): boolean {
  return rolesPermitidos.includes(ctx.rol);
}

export function asegurarRol(
  ctx: Ctx,
  rolesPermitidos: readonly Rol[],
  mensaje = "No tienes permisos para realizar esta acción.",
): void {
  if (!tieneRol(ctx, rolesPermitidos)) {
    throw ErrorDominio.noAutorizado(mensaje, {
      rolActual: ctx.rol,
      rolesPermitidos,
    });
  }
}
