import { ErrorDominio } from "@/shared/kernel";

export const TEMP_MIN_ABSOLUTA = -50;
export const TEMP_MAX_ABSOLUTA = 300;

export function validarRangoTemperatura(tMin: number, tMax: number): void {
  if (!Number.isFinite(tMin) || !Number.isFinite(tMax)) {
    throw ErrorDominio.validacion("Los límites de temperatura deben ser números válidos.");
  }
  if (tMin < TEMP_MIN_ABSOLUTA || tMax > TEMP_MAX_ABSOLUTA) {
    throw ErrorDominio.validacion(
      `El rango permitido debe estar entre ${TEMP_MIN_ABSOLUTA} °C y ${TEMP_MAX_ABSOLUTA} °C.`,
    );
  }
  if (tMin >= tMax) {
    throw ErrorDominio.validacion(
      "La temperatura mínima debe ser menor que la temperatura máxima.",
    );
  }
}

export function estaEnRangoTemperatura(
  valor: number,
  tMin: number,
  tMax: number,
): boolean {
  return valor >= tMin && valor <= tMax;
}
