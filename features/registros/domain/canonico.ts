import { createHash } from "node:crypto";

function normalizarCanonico(valor: unknown): unknown {
  if (valor === null || valor === undefined) {
    return null;
  }
  if (valor instanceof Date) {
    return valor.toISOString();
  }
  if (Array.isArray(valor)) {
    return valor.map(normalizarCanonico);
  }
  if (typeof valor === "object") {
    const ordenado: Record<string, unknown> = {};
    const entradas = Object.entries(valor as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

    for (const [clave, val] of entradas) {
      ordenado[clave] = normalizarCanonico(val);
    }
    return ordenado;
  }
  return valor;
}

/**
 * Serialización JSON determinística con claves ordenadas recursivamente
 * para garantizar que el SHA-256 sea reproducible e verificable.
 */
export function serializarCanonico(valor: unknown): string {
  return JSON.stringify(normalizarCanonico(valor));
}

export interface PayloadCanonicoRegistro {
  readonly empresaId: string;
  readonly plantillaCodigo: string;
  readonly plantillaVersion: number;
  readonly version: number;
  readonly reemplazaAId: string | null;
  readonly motivoCorreccion: string | null;
  readonly areaId: string | null;
  readonly equipoId: string | null;
  readonly valores: Record<string, unknown>;
  readonly fueraDeRango: boolean;
  readonly evidenciasSha256: readonly string[];
  readonly accionCorrectiva: {
    readonly descripcion: string;
    readonly medidaInmediata: string | null;
    readonly evidenciasSha256: readonly string[];
  } | null;
  readonly usuarioId: string;
  readonly firmadoEn: string;
}

export function calcularHashRegistro(payload: PayloadCanonicoRegistro): string {
  const canonico = serializarCanonico({
    ...payload,
    evidenciasSha256: [...payload.evidenciasSha256].sort(),
    accionCorrectiva: payload.accionCorrectiva
      ? {
          ...payload.accionCorrectiva,
          evidenciasSha256: [
            ...payload.accionCorrectiva.evidenciasSha256,
          ].sort(),
        }
      : null,
  });

  return createHash("sha256").update(canonico, "utf8").digest("hex");
}

export function generarCodigoVerificacion(
  fecha: Date,
  sufijoHex: string,
): string {
  const yyyy = fecha.getUTCFullYear();
  const mm = String(fecha.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(fecha.getUTCDate()).padStart(2, "0");
  const sufijo = sufijoHex.replace(/[^a-fA-F0-9]/g, "").slice(0, 6).toUpperCase();
  return `KTC-${yyyy}${mm}${dd}-${sufijo}`;
}
