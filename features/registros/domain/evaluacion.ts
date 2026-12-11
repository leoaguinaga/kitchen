import { ErrorDominio } from "@/shared/kernel";
import type { CampoPlantillaDTO } from "../api/tipos";

export interface RangoEquipo {
  readonly tMin: number;
  readonly tMax: number;
}

export interface EquipoConRango {
  readonly id: string;
  readonly nombre: string;
  readonly tMin: number;
  readonly tMax: number;
}

export interface ResultadoEvaluacionRegistro {
  readonly fueraDeRango: boolean;
  readonly motivos: readonly string[];
}

function esVacio(valor: unknown): boolean {
  if (valor === null || valor === undefined) return true;
  if (typeof valor === "string") return valor.trim() === "";
  if (Array.isArray(valor)) return valor.length === 0;
  if (typeof valor === "object") return Object.keys(valor).length === 0;
  return false;
}

function extraerTemperaturaMedicion(entrada: unknown): number | null {
  if (typeof entrada === "number") {
    return Number.isFinite(entrada) ? entrada : null;
  }
  if (typeof entrada === "string" && entrada.trim() !== "") {
    const n = Number(entrada);
    return Number.isFinite(n) ? n : null;
  }
  if (typeof entrada === "object" && entrada !== null && !Array.isArray(entrada)) {
    const obj = entrada as Record<string, unknown>;
    const raw = obj.temperatura_c ?? obj.temperatura ?? obj.valor;
    if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
    if (typeof raw === "string" && raw.trim() !== "") {
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    }
  }
  return null;
}

export function evaluarValoresRegistro(params: {
  readonly campos: readonly CampoPlantillaDTO[];
  readonly valores: Record<string, unknown>;
  readonly rangoEquipo?: RangoEquipo | null;
  readonly equiposRango?: readonly EquipoConRango[] | null;
}): ResultadoEvaluacionRegistro {
  const motivos: string[] = [];

  // Modo ronda agrupada por área (valores.porEquipo = { [equipoId]: { temperatura_c, puerta_sello_ok, ... } })
  if (
    params.valores.porEquipo !== undefined &&
    typeof params.valores.porEquipo === "object" &&
    params.valores.porEquipo !== null &&
    !Array.isArray(params.valores.porEquipo)
  ) {
    const porEquipo = params.valores.porEquipo as Record<string, unknown>;
    const camposPorEquipo = params.campos.filter(
      (c) => c.tipo === "numero" || c.tipo === "verificacion",
    );
    const camposGenerales = params.campos.filter(
      (c) => c.tipo !== "numero" && c.tipo !== "verificacion",
    );

    const equiposEsperados = params.equiposRango ?? [];
    const listaEquipos: readonly EquipoConRango[] =
      equiposEsperados.length > 0
        ? equiposEsperados
        : Object.keys(porEquipo).map((id) => ({
            id,
            nombre: id,
            tMin: Number.NEGATIVE_INFINITY,
            tMax: Number.POSITIVE_INFINITY,
          }));

    if (listaEquipos.length === 0) {
      throw ErrorDominio.validacion(
        "Registra al menos un equipo en la ronda de temperatura.",
      );
    }

    for (const eq of listaEquipos) {
      const entrada = porEquipo[eq.id];
      if (
        typeof entrada !== "object" ||
        entrada === null ||
        Array.isArray(entrada)
      ) {
        throw ErrorDominio.validacion(
          `Falta registrar la medición de «${eq.nombre}».`,
        );
      }
      const { porEquipo: _subIgnorado, ...valoresEntrada } = entrada as Record<
        string,
        unknown
      >;
      void _subIgnorado;
      const sub = evaluarValoresRegistro({
        campos: camposPorEquipo,
        valores: valoresEntrada,
        rangoEquipo:
          Number.isFinite(eq.tMin) && Number.isFinite(eq.tMax)
            ? { tMin: eq.tMin, tMax: eq.tMax }
            : null,
      });
      for (const m of sub.motivos) {
        motivos.push(`${eq.nombre} · ${m}`);
      }
    }

    if (camposGenerales.length > 0) {
      const { porEquipo: _ignorado, ...valoresGenerales } = params.valores;
      void _ignorado;
      const subGeneral = evaluarValoresRegistro({
        campos: camposGenerales,
        valores: valoresGenerales,
      });
      motivos.push(...subGeneral.motivos);
    }

    return {
      fueraDeRango: motivos.length > 0,
      motivos,
    };
  }

  for (const campo of params.campos) {
    const valor = params.valores[campo.clave];

    if (campo.requerido && esVacio(valor)) {
      throw ErrorDominio.validacion(
        `El campo «${campo.etiqueta}» es obligatorio.`,
      );
    }

    if (esVacio(valor)) continue;

    if (campo.tipo === "numero") {
      const numero = typeof valor === "number" ? valor : Number(valor);
      if (!Number.isFinite(numero)) {
        throw ErrorDominio.validacion(
          `El campo «${campo.etiqueta}» debe ser un número válido.`,
        );
      }

      const usarRangoEquipo =
        params.rangoEquipo != null && campo.clave === "temperatura_c";
      const min = usarRangoEquipo ? params.rangoEquipo.tMin : campo.min;
      const max = usarRangoEquipo ? params.rangoEquipo.tMax : campo.max;

      if (min !== undefined && numero < min) {
        motivos.push(
          `${campo.etiqueta}: ${numero}${campo.unidad ? ` ${campo.unidad}` : ""} debajo del mínimo (${min})`,
        );
      } else if (max !== undefined && numero > max) {
        motivos.push(
          `${campo.etiqueta}: ${numero}${campo.unidad ? ` ${campo.unidad}` : ""} sobre el máximo (${max})`,
        );
      }
    } else if (campo.tipo === "verificacion") {
      if (valor !== "si" && valor !== "no") {
        throw ErrorDominio.validacion(
          `El campo «${campo.etiqueta}» debe responderse con «si» o «no».`,
        );
      }
      if (valor === "no" && campo.critico !== false) {
        motivos.push(`${campo.etiqueta}: No cumple`);
      }
    } else if (campo.tipo === "persona_checklist") {
      if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
        throw ErrorDominio.validacion(
          `Formato inválido para «${campo.etiqueta}».`,
        );
      }
      const mapaPersonas = valor as Record<string, Record<string, unknown>>;
      for (const [personaKey, checks] of Object.entries(mapaPersonas)) {
        if (typeof checks !== "object" || checks === null) continue;
        for (const [itemKey, resp] of Object.entries(checks)) {
          if (resp === "no") {
            motivos.push(`Higiene (${personaKey} · ${itemKey}): No cumple`);
          }
        }
      }
    } else if (campo.tipo === "equipos_temperatura") {
      if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
        throw ErrorDominio.validacion(
          `Formato inválido para «${campo.etiqueta}».`,
        );
      }
      const mapaMediciones = valor as Record<string, unknown>;
      const unidad = campo.unidad ? ` ${campo.unidad}` : " °C";
      const equiposEsperados = params.equiposRango ?? [];

      if (equiposEsperados.length > 0) {
        const revisados = new Set<string>();
        for (const eq of equiposEsperados) {
          const raw = mapaMediciones[eq.id];
          if (raw === undefined || raw === null || raw === "") {
            if (campo.requerido) {
              throw ErrorDominio.validacion(
                `Falta registrar la temperatura de «${eq.nombre}».`,
              );
            }
            continue;
          }
          const temp = extraerTemperaturaMedicion(raw);
          if (temp === null) {
            throw ErrorDominio.validacion(
              `La temperatura de «${eq.nombre}» debe ser un número válido.`,
            );
          }
          revisados.add(eq.id);
          if (temp < eq.tMin) {
            motivos.push(
              `${eq.nombre}: ${temp}${unidad} debajo del mínimo (${eq.tMin}${unidad})`,
            );
          } else if (temp > eq.tMax) {
            motivos.push(
              `${eq.nombre}: ${temp}${unidad} sobre el máximo (${eq.tMax}${unidad})`,
            );
          }
        }

        // Validar también cualquier equipo adicional reportado en el mapa
        for (const [eqId, raw] of Object.entries(mapaMediciones)) {
          if (revisados.has(eqId) || raw === undefined || raw === null || raw === "") {
            continue;
          }
          const temp = extraerTemperaturaMedicion(raw);
          if (temp === null) {
            throw ErrorDominio.validacion(
              `Temperatura inválida para el equipo «${eqId}».`,
            );
          }
        }
      } else {
        for (const [eqId, raw] of Object.entries(mapaMediciones)) {
          const temp = extraerTemperaturaMedicion(raw);
          if (temp === null) {
            throw ErrorDominio.validacion(
              `Temperatura inválida para el equipo «${eqId}».`,
            );
          }
          if (campo.min !== undefined && temp < campo.min) {
            motivos.push(
              `${eqId}: ${temp}${unidad} debajo del mínimo (${campo.min}${unidad})`,
            );
          } else if (campo.max !== undefined && temp > campo.max) {
            motivos.push(
              `${eqId}: ${temp}${unidad} sobre el máximo (${campo.max}${unidad})`,
            );
          }
        }
      }
    }
  }

  return {
    fueraDeRango: motivos.length > 0,
    motivos,
  };
}

export function validarRequisitosFirma(params: {
  readonly campos: readonly CampoPlantillaDTO[];
  readonly fotoObligatoria: boolean;
  readonly valores: Record<string, unknown>;
  readonly rangoEquipo?: RangoEquipo | null;
  readonly equiposRango?: readonly EquipoConRango[] | null;
  readonly evidenciasIds: readonly string[];
  readonly accionCorrectiva?: {
    readonly descripcion: string;
    readonly medidaInmediata?: string;
    readonly evidenciasIds: readonly string[];
  } | null;
}): ResultadoEvaluacionRegistro {
  const evaluacion = evaluarValoresRegistro({
    campos: params.campos,
    valores: params.valores,
    rangoEquipo: params.rangoEquipo,
    equiposRango: params.equiposRango,
  });

  if (params.fotoObligatoria && params.evidenciasIds.length === 0) {
    throw ErrorDominio.reglaNegocio(
      "Esta plantilla exige adjuntar al menos una foto de evidencia antes de firmar.",
    );
  }

  if (evaluacion.fueraDeRango) {
    const desc = params.accionCorrectiva?.descripcion?.trim() ?? "";
    if (desc.length < 5) {
      throw ErrorDominio.reglaNegocio(
        "El registro presenta valores fuera de rango. Registra la acción correctiva antes de firmar.",
        { motivos: evaluacion.motivos },
      );
    }
  }

  return evaluacion;
}
