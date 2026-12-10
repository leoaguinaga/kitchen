import type { Rol } from "@/shared/kernel";

export const TIPOS_EQUIPO = [
  "CAMARA_FRIO",
  "REFRIGERADORA",
  "CONGELADORA",
  "HORNO",
  "VITRINA_FRIA",
  "OTRO",
] as const;

export type TipoEquipo = (typeof TIPOS_EQUIPO)[number];

export interface PersonaDTO {
  readonly id: string;
  readonly nombre: string;
  readonly dni: string | null;
  readonly email: string;
  readonly rol: Rol;
  readonly activo: boolean;
  readonly tienePin: boolean;
  readonly primerIngresoPendiente: boolean;
  readonly consentimientoDatosEn: string | null;
  readonly pinBloqueadoHasta: string | null;
  readonly ultimoIngresoEn: string | null;
  readonly creadoEn: string;
}

export interface PendientesPrimerIngresoDTO {
  readonly contrasena: boolean;
  readonly pin: boolean;
  readonly consentimiento: boolean;
}

export interface PerfilActualDTO {
  readonly id: string;
  readonly nombre: string;
  readonly dni: string | null;
  readonly email: string;
  readonly rol: Rol;
  readonly empresaId: string;
  readonly empresaNombre: string;
  readonly tienePin: boolean;
  readonly primerIngresoPendiente: boolean;
  readonly pendientes: PendientesPrimerIngresoDTO;
  readonly consentimientoDatosEn: string | null;
  readonly activo: boolean;
}

export interface AreaDTO {
  readonly id: string;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly activo: boolean;
  readonly cantidadEquipos: number;
}

export interface EquipoDTO {
  readonly id: string;
  readonly nombre: string;
  readonly codigo: string | null;
  readonly tipo: TipoEquipo;
  readonly areaId: string;
  readonly areaNombre: string;
  readonly tMin: number;
  readonly tMax: number;
  readonly unidad: "C";
  readonly horarios: readonly string[];
  readonly plantillaCodigo: string | null;
  readonly plantillaNombre: string | null;
  readonly activo: boolean;
}

export interface CrearPersonaInput {
  readonly nombre: string;
  readonly dni: string;
  readonly email?: string;
  readonly rol: Rol;
  readonly contrasenaTemporal: string;
}

export interface ActualizarPersonaInput {
  readonly personaId: string;
  readonly nombre: string;
  readonly dni?: string;
  readonly email?: string;
  readonly rol: Rol;
  readonly activo?: boolean;
}

export interface RestablecerAccesoInput {
  readonly personaId: string;
  readonly nuevaContrasenaTemporal?: string;
  readonly reiniciarPin?: boolean;
  readonly desbloquearPin?: boolean;
}

export interface CompletarPrimerIngresoInput {
  readonly nuevaContrasena?: string;
  readonly pin?: string;
  readonly aceptaDatosPersonales?: true;
}

export interface CambiarPinInput {
  readonly pinActual?: string;
  readonly nuevoPin: string;
}

export interface CrearAreaInput {
  readonly nombre: string;
  readonly descripcion?: string;
}

export interface ActualizarAreaInput {
  readonly areaId: string;
  readonly nombre: string;
  readonly descripcion?: string;
  readonly activo?: boolean;
}

export interface CrearEquipoInput {
  readonly nombre: string;
  readonly codigo?: string;
  readonly tipo: TipoEquipo;
  readonly areaId: string;
  readonly tMin: number;
  readonly tMax: number;
}

export interface ActualizarEquipoInput {
  readonly equipoId: string;
  readonly nombre: string;
  readonly codigo?: string;
  readonly tipo: TipoEquipo;
  readonly areaId: string;
  readonly tMin: number;
  readonly tMax: number;
  readonly activo?: boolean;
}
