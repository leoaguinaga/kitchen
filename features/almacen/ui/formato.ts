import type { InsumoResumenDTO, LoteDTO, MovimientoKardexDTO, UnidadInsumo } from "../api/tipos";

export { cantidad, decimal, factor, num, presentacion, soles, unDecimal } from "@/shared/ui";
import { factor } from "@/shared/ui";

/** Texto escrito por la persona ("2,5") → número en unidad base, o null. */
export function aBase(texto: string, u: UnidadInsumo): number | null {
  const limpio = texto.trim().replace(",", ".");
  if (!limpio) return null;
  const n = Number(limpio);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * factor(u)) : null;
}

const fmtDia = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "America/Lima" });
const fmtDiaSemana = new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "numeric", month: "short", timeZone: "America/Lima" });
const fmtHora = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Lima" });
const fmtISO = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" });
const sinPunto = (s: string) => s.replace(/\./g, "");

export const dia = (iso: string) => sinPunto(fmtDia.format(new Date(iso)));
export const diaHora = (iso: string) => `${dia(iso)} · ${fmtHora.format(new Date(iso))}`;
/** Fecha de vencimiento cercana con día de semana ("jue 10 dic"). */
export const diaSemana = (iso: string) => sinPunto(fmtDiaSemana.format(new Date(iso))).replace(",", "");

/** Días hasta el vencimiento, contados en hora de Perú (0 = hoy, negativo = vencido). */
export function diasParaVencer(iso: string, ahora = new Date()): number {
  const a = Date.parse(fmtISO.format(new Date(iso)));
  const b = Date.parse(fmtISO.format(ahora));
  return Math.round((a - b) / 86_400_000);
}

export function textoVence(iso: string): { texto: string; tono: "alerta" | "pendiente" | "neutral" } {
  const d = diasParaVencer(iso);
  if (d < 0) return { texto: "Vencido", tono: "alerta" };
  if (d === 0) return { texto: "Vence hoy", tono: "alerta" };
  if (d <= 2) return { texto: `Vence ${diaSemana(iso).split(" ")[0]}`, tono: "alerta" };
  if (d <= 7) return { texto: `${d} días`, tono: "pendiente" };
  return { texto: dia(iso), tono: "neutral" };
}

export function estadoInsumo(i: InsumoResumenDTO): { texto: string; tono: "ok" | "alerta" | "pendiente" | "neutral" } {
  if (i.stockActual <= 0) return { texto: "Sin stock", tono: "alerta" };
  if (i.bajoStock) return { texto: "Stock bajo", tono: "alerta" };
  if (i.porVencer) return { texto: "Vence pronto", tono: "pendiente" };
  return { texto: "Normal", tono: "ok" };
}

/** FEFO: primero el que vence antes; sin fecha al final; empate por antigüedad. */
export function ordenFefo<T extends Pick<LoteDTO, "fechaVencimiento" | "creadoEn">>(lotes: readonly T[]): T[] {
  return [...lotes].sort((a, b) => {
    if (a.fechaVencimiento !== b.fechaVencimiento) {
      if (!a.fechaVencimiento) return 1;
      if (!b.fechaVencimiento) return -1;
      return a.fechaVencimiento < b.fechaVencimiento ? -1 : 1;
    }
    return a.creadoEn < b.creadoEn ? -1 : 1;
  });
}

/** Reparte una cantidad entre lotes en orden FEFO (vista previa de M22; el servidor hace el reparto real). */
export function planFefo(lotes: readonly LoteDTO[], total: number) {
  let resta = total;
  const plan: { lote: LoteDTO; toma: number; queda: number }[] = [];
  for (const l of ordenFefo(lotes.filter((x) => x.cantidadDisponible > 0))) {
    if (resta <= 0) break;
    const toma = Math.min(resta, l.cantidadDisponible);
    plan.push({ lote: l, toma, queda: l.cantidadDisponible - toma });
    resta -= toma;
  }
  return { plan, falta: Math.max(0, resta) };
}

export const TIPO_MOVIMIENTO: Record<MovimientoKardexDTO["tipo"], { texto: string; tono: "ok" | "info" | "alerta" | "pendiente" }> = {
  INGRESO: { texto: "Ingreso", tono: "ok" },
  PRODUCCION: { texto: "Producción", tono: "info" },
  SALIDA: { texto: "Salida", tono: "alerta" },
  AJUSTE: { texto: "Ajuste", tono: "pendiente" },
};

/** Motivos de salida de M22. Se guardan como texto en `motivo`; el kardex los muestra tal cual. */
export const MOTIVOS_SALIDA = ["Producción", "Merma", "Vencido"] as const;
