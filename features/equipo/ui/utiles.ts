import type { Rol } from "@/shared/kernel";
import type { Tono } from "@/shared/ui";
import type { PersonaDTO, TipoEquipo } from "../api/tipos";

export const NOMBRE_ROL: Record<Rol, string> = {
  DUENO: "Dueño",
  SUPERVISOR: "Supervisor",
  OPERARIO: "Operario",
};

export const TONO_ROL: Record<Rol, Tono> = {
  DUENO: "marca",
  SUPERVISOR: "info",
  OPERARIO: "neutral",
};

export const NOMBRE_TIPO_EQUIPO: Record<TipoEquipo, string> = {
  CAMARA_FRIO: "Cámara de frío",
  REFRIGERADORA: "Refrigeradora",
  CONGELADORA: "Congeladora",
  HORNO: "Horno",
  VITRINA_FRIA: "Vitrina fría",
  OTRO: "Otro",
};

/** Igual que el dominio (persona.ts): el dueño gestiona a todos; el supervisor, solo a operarios. */
export function puedeGestionar(actor: Rol, objetivo: Rol): boolean {
  if (actor === "DUENO") return true;
  return actor === "SUPERVISOR" && objetivo === "OPERARIO";
}

/** 1111, 1234, 4321: fáciles de adivinar mirando por encima del hombro. */
export function pinDebil(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  const d = pin.split("").map(Number);
  const asc = d.every((n, i) => i === 0 || n === d[i - 1]! + 1);
  const desc = d.every((n, i) => i === 0 || n === d[i - 1]! - 1);
  return asc || desc;
}

/**
 * Contraseña temporal para entregar en persona o por WhatsApp: 8 caracteres en dos grupos, sin letras que se
 * confunden (0/O, 1/I/L). La persona la cambia en su primer ingreso.
 */
export function generarContrasenaTemporal(): string {
  const alfabeto = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = new Uint32Array(8);
  crypto.getRandomValues(bytes);
  const c = Array.from(bytes, (b) => alfabeto[b % alfabeto.length]).join("");
  return `${c.slice(0, 4)}-${c.slice(4)}`;
}

export type EstadoPin = { tono: Tono; texto: string };

export function estadoPin(p: PersonaDTO, ahora = Date.now()): EstadoPin {
  if (!p.activo) return { tono: "neutral", texto: "Desactivado" };
  if (p.pinBloqueadoHasta && Date.parse(p.pinBloqueadoHasta) > ahora) return { tono: "alerta", texto: "Bloqueado" };
  if (p.tienePin) return { tono: "ok", texto: "Configurado" };
  return { tono: "pendiente", texto: "Falta crear" };
}

const formatoFecha = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Lima" });

export function fechaCorta(iso: string): string {
  return formatoFecha.format(new Date(iso)).replace(".", "");
}

export function rangoTemperatura(tMin: number, tMax: number): string {
  const f = (n: number) => n.toLocaleString("es-PE", { maximumFractionDigits: 1 }).replace("-", "−");
  return `${f(tMin)} a ${f(tMax)} °C`;
}

const formatoHora = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Lima" });
const formatoDia = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "America/Lima" });
const diaLima = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(d);

/** Figma W6 «Último ingreso»: "hoy 13:20", "ayer 18:10", "3 dic" o "nunca". */
export function ultimoIngreso(iso: string | null, ahora = new Date()): string {
  if (!iso) return "nunca";
  const d = new Date(iso);
  const ayer = new Date(ahora.getTime() - 86_400_000);
  if (diaLima(d) === diaLima(ahora)) return `hoy ${formatoHora.format(d)}`;
  if (diaLima(d) === diaLima(ayer)) return `ayer ${formatoHora.format(d)}`;
  const texto = formatoDia.format(d).replace(".", "");
  return d.getFullYear() === ahora.getFullYear() ? texto : `${texto} ${d.getFullYear()}`;
}
