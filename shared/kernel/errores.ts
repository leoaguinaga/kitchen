export type CodigoErrorDominio =
  | "NO_AUTENTICADO"
  | "NO_AUTORIZADO"
  | "NO_ENCONTRADO"
  | "CONFLICTO"
  | "VALIDACION"
  | "REGLA_NEGOCIO"
  | "PIN_INCORRECTO"
  | "PIN_BLOQUEADO"
  | "INMUTABLE"
  | "STOCK_INSUFICIENTE"
  | "PRIMER_INGRESO_PENDIENTE";

export class ErrorDominio extends Error {
  readonly codigo: CodigoErrorDominio;
  readonly detalles?: Record<string, unknown>;

  constructor(
    codigo: CodigoErrorDominio,
    mensaje: string,
    detalles?: Record<string, unknown>,
  ) {
    super(mensaje);
    this.name = "ErrorDominio";
    this.codigo = codigo;
    this.detalles = detalles;
  }

  static noAutenticado(mensaje = "Sesión requerida.") {
    return new ErrorDominio("NO_AUTENTICADO", mensaje);
  }

  static noAutorizado(
    mensaje = "No tienes permisos para realizar esta acción.",
    detalles?: Record<string, unknown>,
  ) {
    return new ErrorDominio("NO_AUTORIZADO", mensaje, detalles);
  }

  static noEncontrado(mensaje: string, detalles?: Record<string, unknown>) {
    return new ErrorDominio("NO_ENCONTRADO", mensaje, detalles);
  }

  static conflicto(mensaje: string, detalles?: Record<string, unknown>) {
    return new ErrorDominio("CONFLICTO", mensaje, detalles);
  }

  static validacion(mensaje: string, detalles?: Record<string, unknown>) {
    return new ErrorDominio("VALIDACION", mensaje, detalles);
  }

  static reglaNegocio(mensaje: string, detalles?: Record<string, unknown>) {
    return new ErrorDominio("REGLA_NEGOCIO", mensaje, detalles);
  }

  static inmutable(
    mensaje = "Este registro ya está firmado y no se puede modificar.",
    detalles?: Record<string, unknown>,
  ) {
    return new ErrorDominio("INMUTABLE", mensaje, detalles);
  }
}

export function esErrorDominio(error: unknown): error is ErrorDominio {
  return error instanceof ErrorDominio;
}
