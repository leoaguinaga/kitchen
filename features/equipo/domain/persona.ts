import { ErrorDominio, type Rol } from "@/shared/kernel";

export const LONGITUD_MIN_CONTRASENA = 8;

export function normalizarDni(dni: string): string {
  const limpio = dni.trim().toLowerCase();
  if (!/^[a-z0-9]{6,15}$/.test(limpio)) {
    throw ErrorDominio.validacion(
      "El DNI o documento debe tener entre 6 y 15 caracteres alfanuméricos.",
    );
  }
  return limpio;
}

export function generarCorreoInterno(dni: string, empresaId: string): string {
  const slugEmpresa = empresaId.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return `${dni.toLowerCase()}@personal.${slugEmpresa}.kitchen.local`;
}

export function validarContrasena(contrasena: string): void {
  if (contrasena.length < LONGITUD_MIN_CONTRASENA) {
    throw ErrorDominio.validacion(
      `La contraseña debe tener al menos ${LONGITUD_MIN_CONTRASENA} caracteres.`,
    );
  }
  if (contrasena.length > 128) {
    throw ErrorDominio.validacion("La contraseña es demasiado larga.");
  }
}

export function puedeGestionarRol(rolActor: Rol, rolObjetivo: Rol): boolean {
  if (rolActor === "DUENO") return true;
  if (rolActor === "SUPERVISOR") return rolObjetivo === "OPERARIO";
  return false;
}
