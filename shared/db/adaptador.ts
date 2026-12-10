import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Determina si una URL de Postgres apunta a Neon (producción/preview)
 * frente a un servidor Postgres estándar (desarrollo local).
 */
export function esHostNeon(databaseUrl: string): boolean {
  const { hostname } = new URL(databaseUrl);
  const host = hostname.toLowerCase();
  return host === "neon.tech" || host.endsWith(".neon.tech");
}

export function crearAdaptadorPrisma(databaseUrl: string) {
  if (esHostNeon(databaseUrl)) {
    return new PrismaNeon({ connectionString: databaseUrl });
  }
  return new PrismaPg({ connectionString: databaseUrl });
}
