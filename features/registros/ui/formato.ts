import type { RegistroResumenDTO } from "../api/tipos";

const ZONA = "America/Lima";

const fmtHora = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: ZONA });
const fmtDia = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: ZONA });
const fmtDiaAnio = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", year: "numeric", timeZone: ZONA });
const fmtFechaISO = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: ZONA });
const fmtLargo = new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

const sinPunto = (s: string) => s.replace(".", "");

/** "13:04" */
export const hora = (iso: string | Date) => fmtHora.format(new Date(iso));
/** "8 dic" */
export const diaCorto = (iso: string | Date) => sinPunto(fmtDia.format(new Date(iso)));
/** "8 dic 2026" */
export const diaConAnio = (iso: string | Date) => sinPunto(fmtDiaAnio.format(new Date(iso)));
/** "8 dic · 13:04" */
export const diaHora = (iso: string | Date) => `${diaCorto(iso)} · ${hora(iso)}`;
/** Fecha de Lima "2026-12-08". */
export const fechaLima = (d: string | Date = new Date()) => fmtFechaISO.format(new Date(d));

/** "2026-12-10" → "Jueves 10 de diciembre". */
export function fechaLarga(fechaISO: string): string {
  const t = fmtLargo.format(new Date(`${fechaISO}T12:00:00Z`)).replace(",", "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Suma días a una fecha "AAAA-MM-DD". */
export function sumarDias(fechaISO: string, dias: number): string {
  const d = new Date(`${fechaISO}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Encabezado de grupo por día: "Hoy", "Ayer" o "Lunes 8 de diciembre". */
export function nombreDia(fechaISO: string, hoy = fechaLima()): string {
  if (fechaISO === hoy) return "Hoy";
  if (fechaISO === sumarDias(hoy, -1)) return "Ayer";
  return fechaLarga(fechaISO);
}

/** Agrupa registros por día de firma (hora de Lima), en el orden en que llegan. */
export function agruparPorDia<T extends { firmadoEn: string }>(items: readonly T[]): { fecha: string; items: T[] }[] {
  const grupos: { fecha: string; items: T[] }[] = [];
  for (const it of items) {
    const f = fechaLima(it.firmadoEn);
    const g = grupos.at(-1);
    if (g?.fecha === f) g.items.push(it);
    else grupos.push({ fecha: f, items: [it] });
  }
  return grupos;
}

export type TonoResultado = "ok" | "pendiente" | "alerta" | "neutral" | "info";

/** Etiqueta de resultado de un registro en listas (M14, W5). */
export function resultadoRegistro(r: Pick<RegistroResumenDTO, "estado" | "version" | "fueraDeRango" | "vistoBuenoEstado">): { tono: TonoResultado; texto: string } {
  if (r.estado === "REEMPLAZADO") return { tono: "neutral", texto: `Reemplazado · v${r.version}` };
  if (r.vistoBuenoEstado === "PENDIENTE") return { tono: "pendiente", texto: "Visto bueno pendiente" };
  if (r.vistoBuenoEstado === "OBSERVADO") return { tono: "alerta", texto: "Observado" };
  if (r.fueraDeRango && r.vistoBuenoEstado !== "APROBADO") return { tono: "alerta", texto: "Fuera de rango" };
  if (r.version > 1) return { tono: "info", texto: `Corregido · v${r.version}` };
  if (r.fueraDeRango) return { tono: "ok", texto: "Con visto bueno" };
  return { tono: "ok", texto: "Firmado" };
}

/** Nombre corto: "Rosa Paredes" → "Rosa P." */
export function nombreCorto(nombre: string): string {
  const [n, a] = nombre.trim().split(/\s+/);
  return a ? `${n} ${a[0]}.` : n;
}
