import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/shared/db";
import {
  asegurarRol,
  ErrorDominio,
  esRolValido,
  type Ctx,
  type Rol,
} from "@/shared/kernel";
import { auth } from "./auth";
import { RUTA_INGRESAR, RUTA_PRIMER_INGRESO } from "./rutas";

export interface SesionActual extends Ctx {
  readonly nombre: string;
  readonly email: string;
  readonly dni: string | null;
  readonly empresaNombre: string;
  readonly primerIngresoPendiente: boolean;
}

export interface OpcionesRequireSesion {
  /**
   * Permitir el acceso aun cuando el usuario no ha completado su primer ingreso
   * (cambio de contraseña, PIN y consentimiento Ley 29733).
   */
  readonly permitirPrimerIngreso?: boolean;
  /** Roles autorizados para esta operación. */
  readonly roles?: readonly Rol[];
}

export async function obtenerSesion(): Promise<SesionActual | null> {
  const encabezados = await headers();
  const resultado = await auth.api.getSession({ headers: encabezados });

  if (!resultado?.user) {
    return null;
  }

  const u = resultado.user;
  if (!u.activo || u.banned) {
    return null;
  }
  if (!u.empresaId || !esRolValido(u.rol)) {
    return null;
  }

  const empresa = await prisma.empresa.findUnique({
    where: { id: u.empresaId },
    select: { nombre: true, activa: true },
  });
  if (!empresa?.activa) {
    return null;
  }

  return {
    empresaId: u.empresaId,
    usuarioId: u.id,
    rol: u.rol,
    nombre: u.name,
    email: u.email,
    dni: u.username ?? null,
    empresaNombre: empresa.nombre,
    primerIngresoPendiente: Boolean(u.primerIngresoPendiente),
  };
}

/**
 * Capa de acceso a datos para Server Components y Server Actions.
 * Verifica la sesión en servidor, obliga a completar primer ingreso y valida rol.
 */
export async function requireSesion(
  opciones: OpcionesRequireSesion = {},
): Promise<SesionActual> {
  const sesion = await obtenerSesion();

  if (!sesion) {
    redirect(RUTA_INGRESAR);
  }

  if (sesion.primerIngresoPendiente && !opciones.permitirPrimerIngreso) {
    redirect(RUTA_PRIMER_INGRESO);
  }

  if (opciones.roles) {
    asegurarRol(sesion, opciones.roles);
  }

  return sesion;
}

/**
 * Variante para Route Handlers (`/api/...`) que lanza `ErrorDominio`
 * en lugar de emitir una redirección HTML de Next.
 */
export async function requireSesionApi(
  opciones: OpcionesRequireSesion = {},
): Promise<SesionActual> {
  const sesion = await obtenerSesion();

  if (!sesion) {
    throw ErrorDominio.noAutenticado();
  }

  if (sesion.primerIngresoPendiente && !opciones.permitirPrimerIngreso) {
    throw new ErrorDominio(
      "PRIMER_INGRESO_PENDIENTE",
      "Debes completar tu primer ingreso antes de continuar.",
    );
  }

  if (opciones.roles) {
    asegurarRol(sesion, opciones.roles);
  }

  return sesion;
}
