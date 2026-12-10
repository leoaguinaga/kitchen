import "server-only";
import { headers } from "next/headers";
import type { Prisma, PrismaClient } from "./generated/client";

export interface ContextoRed {
  readonly ip: string | null;
  readonly userAgent: string | null;
  readonly pais: string | null;
  readonly ciudad: string | null;
}

const CONTEXTO_VACIO: ContextoRed = {
  ip: null,
  userAgent: null,
  pais: null,
  ciudad: null,
};

function limpiarHeader(valor: string | null, maxLen: number): string | null {
  if (!valor) return null;
  const limpio = valor.trim();
  if (!limpio) return null;
  return limpio.length > maxLen ? limpio.slice(0, maxLen) : limpio;
}

export function extraerContextoRedDeHeaders(
  h: Pick<Headers, "get">,
): ContextoRed {
  const forwarded = h.get("x-forwarded-for");
  const primerIp = forwarded ? forwarded.split(",")[0] ?? null : null;
  const ip =
    limpiarHeader(primerIp, 64) ??
    limpiarHeader(h.get("x-real-ip"), 64) ??
    limpiarHeader(h.get("cf-connecting-ip"), 64);

  const userAgent = limpiarHeader(h.get("user-agent"), 300);
  const pais = limpiarHeader(h.get("x-vercel-ip-country"), 8);
  const ciudadRaw = limpiarHeader(h.get("x-vercel-ip-city"), 80);
  let ciudad = ciudadRaw;
  if (ciudadRaw) {
    try {
      ciudad = decodeURIComponent(ciudadRaw);
    } catch {
      ciudad = ciudadRaw;
    }
  }

  return { ip, userAgent, pais, ciudad };
}

/**
 * Obtiene IP, User-Agent y geolocalización aproximada (headers de Vercel)
 * del request actual. Fuera de un request HTTP (seeds, scripts, tests) devuelve nulls.
 */
export async function obtenerContextoRed(): Promise<ContextoRed> {
  try {
    const h = await headers();
    return extraerContextoRedDeHeaders(h);
  } catch {
    return CONTEXTO_VACIO;
  }
}

export type ClienteAuditoria = Pick<PrismaClient, "auditoria"> | Prisma.TransactionClient;

export interface EntradaAuditoria {
  readonly empresaId: string;
  readonly usuarioId: string;
  readonly accion: string;
  readonly entidad: string;
  readonly entidadId: string;
  readonly detalle?: Prisma.InputJsonValue;
  readonly ip?: string | null;
  readonly userAgent?: string | null;
}

/**
 * Inserta una entrada inmutable en `auditoria` (append-only) enriquecida
 * automáticamente con IP y User-Agent del request actual.
 */
export async function registrarAuditoria(
  cliente: ClienteAuditoria,
  entrada: EntradaAuditoria,
): Promise<void> {
  const necesitaRed =
    entrada.ip === undefined || entrada.userAgent === undefined;
  const red = necesitaRed ? await obtenerContextoRed() : CONTEXTO_VACIO;

  await cliente.auditoria.create({
    data: {
      empresaId: entrada.empresaId,
      usuarioId: entrada.usuarioId,
      accion: entrada.accion,
      entidad: entrada.entidad,
      entidadId: entrada.entidadId,
      detalle: entrada.detalle,
      ip: entrada.ip !== undefined ? entrada.ip : red.ip,
      userAgent:
        entrada.userAgent !== undefined ? entrada.userAgent : red.userAgent,
    },
  });
}
