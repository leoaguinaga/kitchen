import { ErrorDominio } from "@/shared/kernel";
import { redondear } from "./costos";

export const UMBRAL_VISTO_BUENO_AJUSTE_PCT = 5;

export interface EvaluacionAjuste {
  readonly stockSistema: number;
  readonly stockFisico: number;
  readonly diferencia: number;
  readonly porcentajeDiferencia: number;
  readonly requiereVistoBueno: boolean;
}

export function evaluarAjusteInventario(
  stockSistema: number,
  stockFisico: number,
): EvaluacionAjuste {
  if (!Number.isInteger(stockFisico) || stockFisico < 0) {
    throw ErrorDominio.validacion(
      "El stock físico contado debe ser un número entero mayor o igual a cero.",
    );
  }

  const diferencia = stockFisico - stockSistema;
  if (diferencia === 0) {
    throw ErrorDominio.validacion(
      "El stock físico coincide con el sistema; no hace falta ajuste.",
    );
  }

  const porcentajeDiferencia =
    stockSistema > 0
      ? redondear((Math.abs(diferencia) / stockSistema) * 100, 2)
      : 100;

  return {
    stockSistema,
    stockFisico,
    diferencia,
    porcentajeDiferencia,
    requiereVistoBueno: porcentajeDiferencia > UMBRAL_VISTO_BUENO_AJUSTE_PCT,
  };
}
