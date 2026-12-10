import { esErrorDominio, type CodigoErrorDominio, type ErrorDominio } from "./errores";

export type Result<T, E = ErrorDominio> =
  | { readonly ok: true; readonly valor: T }
  | { readonly ok: false; readonly error: E };

export type ActionResult<T = void> =
  | { readonly ok: true; readonly data: T }
  | {
      readonly ok: false;
      readonly codigo: CodigoErrorDominio;
      readonly mensaje: string;
      readonly detalles?: Record<string, unknown>;
    };

export function actionOk<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function actionError(
  codigo: CodigoErrorDominio,
  mensaje: string,
  detalles?: Record<string, unknown>,
): ActionResult<never> {
  return { ok: false, codigo, mensaje, ...(detalles ? { detalles } : {}) };
}

export function errorAActionResult(error: unknown): ActionResult<never> {
  if (esErrorDominio(error)) {
    return actionError(error.codigo, error.message, error.detalles);
  }
  return actionError(
    "REGLA_NEGOCIO",
    "Ocurrió un error inesperado. Inténtalo nuevamente.",
  );
}

export function ok<T>(valor: T): Result<T, never> {
  return { ok: true, valor };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

export function isOk<T, E>(
  result: Result<T, E>,
): result is { readonly ok: true; readonly valor: T } {
  return result.ok;
}

export function isErr<T, E>(
  result: Result<T, E>,
): result is { readonly ok: false; readonly error: E } {
  return !result.ok;
}

export function mapResult<T, U, E>(
  result: Result<T, E>,
  fn: (valor: T) => U,
): Result<U, E> {
  return result.ok ? ok(fn(result.valor)) : result;
}
