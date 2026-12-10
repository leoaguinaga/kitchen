import type { Rol } from "@/shared/kernel";
import type {
  AreaDTO,
  EquipoDTO,
  PerfilActualDTO,
  PersonaDTO,
  TipoEquipo,
} from "../api/tipos";

export interface PinHasher {
  hash(pin: string): Promise<string>;
  verificar(pin: string, hash: string): Promise<boolean>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verificar(password: string, hash: string): Promise<boolean>;
}

export interface EstadoPinUsuario {
  readonly usuarioId: string;
  readonly activo: boolean;
  readonly pinFirmaHash: string | null;
  readonly pinIntentosFallidos: number;
  readonly pinBloqueadoHasta: Date | null;
}

export interface EstadoPrimerIngresoUsuario {
  readonly usuarioId: string;
  readonly activo: boolean;
  readonly cambioContrasenaPendiente: boolean;
  readonly tienePin: boolean;
  readonly tieneConsentimiento: boolean;
}

export interface EquipoRepositorio {
  obtenerPerfil(usuarioId: string): Promise<PerfilActualDTO | null>;
  listarPersonas(): Promise<PersonaDTO[]>;
  obtenerPersona(personaId: string): Promise<PersonaDTO | null>;
  contarDuenosActivos(): Promise<number>;

  crearPersonaConCuenta(datos: {
    readonly actorUsuarioId: string;
    readonly nombre: string;
    readonly dni: string;
    readonly email: string;
    readonly rol: Rol;
    readonly passwordHash: string;
  }): Promise<PersonaDTO>;

  actualizarPersona(datos: {
    readonly actorUsuarioId: string;
    readonly personaId: string;
    readonly nombre: string;
    readonly dni?: string;
    readonly email?: string;
    readonly rol: Rol;
    readonly activo?: boolean;
  }): Promise<PersonaDTO>;

  cambiarEstadoPersona(datos: {
    readonly actorUsuarioId: string;
    readonly personaId: string;
    readonly activo: boolean;
  }): Promise<{ readonly personaId: string; readonly activo: boolean }>;

  restablecerAccesoPersona(datos: {
    readonly actorUsuarioId: string;
    readonly personaId: string;
    readonly passwordHash?: string;
    readonly reiniciarPin: boolean;
    readonly desbloquearPin: boolean;
    readonly marcarPrimerIngreso: boolean;
  }): Promise<{ readonly personaId: string; readonly sesionesRevocadas: number }>;

  obtenerEstadoPrimerIngreso(
    usuarioId: string,
  ): Promise<EstadoPrimerIngresoUsuario | null>;

  completarPrimerIngreso(datos: {
    readonly usuarioId: string;
    readonly passwordHash?: string;
    readonly pinHash?: string;
    readonly consentimientoEn?: Date;
  }): Promise<void>;

  obtenerEstadoPin(usuarioId: string): Promise<EstadoPinUsuario | null>;
  registrarFalloPin(
    usuarioId: string,
    intentos: number,
    bloqueadoHasta: Date | null,
  ): Promise<void>;
  limpiarFallosPin(usuarioId: string): Promise<void>;
  actualizarPinHash(usuarioId: string, pinHash: string): Promise<void>;

  listarAreas(): Promise<AreaDTO[]>;
  obtenerArea(areaId: string): Promise<AreaDTO | null>;
  crearArea(datos: {
    readonly actorUsuarioId: string;
    readonly nombre: string;
    readonly descripcion: string | null;
  }): Promise<AreaDTO>;
  actualizarArea(datos: {
    readonly actorUsuarioId: string;
    readonly areaId: string;
    readonly nombre: string;
    readonly descripcion: string | null;
    readonly activo?: boolean;
  }): Promise<AreaDTO>;

  listarEquipos(filtros?: {
    readonly areaId?: string;
    readonly soloActivos?: boolean;
  }): Promise<EquipoDTO[]>;
  obtenerEquipo(equipoId: string): Promise<EquipoDTO | null>;
  crearEquipo(datos: {
    readonly actorUsuarioId: string;
    readonly nombre: string;
    readonly codigo: string | null;
    readonly tipo: TipoEquipo;
    readonly areaId: string;
    readonly tMin: number;
    readonly tMax: number;
  }): Promise<EquipoDTO>;
  actualizarEquipo(datos: {
    readonly actorUsuarioId: string;
    readonly equipoId: string;
    readonly nombre: string;
    readonly codigo: string | null;
    readonly tipo: TipoEquipo;
    readonly areaId: string;
    readonly tMin: number;
    readonly tMax: number;
    readonly activo?: boolean;
  }): Promise<EquipoDTO>;
}
