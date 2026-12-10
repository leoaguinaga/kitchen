export const RUTA_INGRESAR = "/ingresar";
export const RUTA_PRIMER_INGRESO = "/primer-ingreso";
export const RUTA_INICIO_APP = "/hoy";

export const PREFIJOS_PUBLICOS = [RUTA_INGRESAR, "/verificar"] as const;

export function esRutaPublica(
  pathname: string,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  if (
    nodeEnv !== "production" &&
    (pathname === "/dev" || pathname.startsWith("/dev/"))
  ) {
    return true;
  }

  return PREFIJOS_PUBLICOS.some(
    (prefijo) => pathname === prefijo || pathname.startsWith(`${prefijo}/`),
  );
}
