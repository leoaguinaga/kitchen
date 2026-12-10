import type { CampoPlantillaDTO } from "../api/tipos";

/**
 * Evaluación en vivo mientras la persona llena el formulario: qué está fuera de rango y qué falta.
 * Copia la regla de domain/evaluacion.ts (el servidor vuelve a evaluar al firmar y es quien manda).
 * Si cambias una, cambia la otra.
 */

export type EquipoRango = { id: string; nombre: string; tMin: number; tMax: number };

/** Un motivo de "fuera de rango", con el texto que se muestra en "¿Qué hiciste con …?". */
export type Motivo = { id: string; texto: string };

/** "3,2" → 3.2. Vacío o inválido → null. */
export function aNumero(texto: unknown): number | null {
  if (typeof texto === "number") return Number.isFinite(texto) ? texto : null;
  if (typeof texto !== "string") return null;
  const limpio = texto.trim().replace(",", ".").replace("−", "-");
  if (limpio === "" || limpio === "-") return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
}

export function vacio(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") return Object.keys(v).length === 0;
  return false;
}

/** Rango del campo numérico: el del equipo para la temperatura; si no, el de la plantilla. */
export function rangoDe(campo: CampoPlantillaDTO, equipo: EquipoRango | null): { min?: number; max?: number } {
  if (equipo && campo.clave === "temperatura_c") return { min: equipo.tMin, max: equipo.tMax };
  return { min: campo.min, max: campo.max };
}

export function numeroFuera(n: number | null, rango: { min?: number; max?: number }): boolean {
  if (n === null) return false;
  return (rango.min !== undefined && n < rango.min) || (rango.max !== undefined && n > rango.max);
}

/** Una verificación "no" cuenta como fuera de rango salvo que el campo diga critico: false (igual que el dominio). */
export function verificacionFuera(campo: CampoPlantillaDTO, v: unknown): boolean {
  return v === "no" && campo.critico !== false;
}

export function textoRango(rango: { min?: number; max?: number }, unidad?: string): string {
  const u = unidad ? ` ${unidad}` : "";
  const f = (n: number) => n.toLocaleString("es-PE", { maximumFractionDigits: 1 }).replace("-", "−");
  if (rango.min !== undefined && rango.max !== undefined) return `${f(rango.min)} a ${f(rango.max)}${u}`;
  if (rango.max !== undefined) return `≤ ${f(rango.max)}${u}`;
  if (rango.min !== undefined) return `≥ ${f(rango.min)}${u}`;
  return "";
}
