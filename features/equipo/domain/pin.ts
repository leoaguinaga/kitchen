import { ErrorDominio } from "@/shared/kernel";

export const LONGITUD_PIN = 4;
export const MAX_INTENTOS_PIN = 5;
export const MINUTOS_BLOQUEO_PIN = 15;

export function validarFormatoPin(pin: string): string {
  const limpio = pin.trim();
  if (!/^\d{4}$/.test(limpio)) {
    throw ErrorDominio.validacion(
      `El PIN de firma debe tener exactamente ${LONGITUD_PIN} dígitos numéricos.`,
    );
  }
  return limpio;
}

const SECUENCIAS_DEBILES = new Set([
  "0123",
  "1234",
  "2345",
  "3456",
  "4567",
  "5678",
  "6789",
  "9876",
  "8765",
  "7654",
  "6543",
  "5432",
  "4321",
  "3210",
]);

export function esPinDebil(pin: string): boolean {
  if (/^(\d)\1{3}$/.test(pin)) return true;
  return SECUENCIAS_DEBILES.has(pin);
}

/**
 * Validación al crear o cambiar un PIN nuevo: exige 4 dígitos y rechaza
 * combinaciones obvias (dígitos repetidos como 1111 o secuencias como 1234/4321).
 */
export function validarPinSeguro(pin: string): string {
  const limpio = validarFormatoPin(pin);
  if (esPinDebil(limpio)) {
    throw ErrorDominio.validacion(
      "Elige un PIN más seguro (evita dígitos repetidos o secuencias como 1111, 1234 o 4321).",
    );
  }
  return limpio;
}

export interface EstadoBloqueoPin {
  readonly intentosFallidos: number;
  readonly bloqueadoHasta: Date | null;
}

export function estaPinBloqueado(
  estado: EstadoBloqueoPin,
  ahora: Date,
): boolean {
  return (
    estado.bloqueadoHasta !== null &&
    estado.bloqueadoHasta.getTime() > ahora.getTime()
  );
}

export interface ResultadoFalloPin {
  readonly nuevosIntentos: number;
  readonly bloqueadoHasta: Date | null;
  readonly intentosRestantes: number;
  readonly quedoBloqueado: boolean;
}

export function calcularFalloPin(
  intentosPrevios: number,
  ahora: Date,
): ResultadoFalloPin {
  const base = Math.max(0, intentosPrevios);
  const nuevosIntentos = base + 1;

  if (nuevosIntentos >= MAX_INTENTOS_PIN) {
    const bloqueadoHasta = new Date(
      ahora.getTime() + MINUTOS_BLOQUEO_PIN * 60_000,
    );
    return {
      nuevosIntentos,
      bloqueadoHasta,
      intentosRestantes: 0,
      quedoBloqueado: true,
    };
  }

  return {
    nuevosIntentos,
    bloqueadoHasta: null,
    intentosRestantes: MAX_INTENTOS_PIN - nuevosIntentos,
    quedoBloqueado: false,
  };
}
