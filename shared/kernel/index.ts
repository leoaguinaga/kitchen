export { ROLES, asegurarRol, esRolValido, tieneRol } from "./ctx";
export type { Ctx, Rol } from "./ctx";

export { ErrorDominio, esErrorDominio } from "./errores";
export type { CodigoErrorDominio } from "./errores";

export {
  actionError,
  actionOk,
  err,
  errorAActionResult,
  isErr,
  isOk,
  mapResult,
  ok,
} from "./result";
export type { ActionResult, Result } from "./result";

export { crearRelojFijo, relojSistema } from "./reloj";
export type { Reloj } from "./reloj";
