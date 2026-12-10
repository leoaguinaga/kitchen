import "server-only";
import { env } from "@/shared/env";
import { crearAdaptadorPrisma } from "./adaptador";
import { PrismaClient } from "./generated/client";

const globalForPrisma = globalThis as unknown as {
  __kitchenPrisma?: PrismaClient;
};

export function crearPrismaClient(databaseUrl = env.DATABASE_URL): PrismaClient {
  const adapter = crearAdaptadorPrisma(databaseUrl);
  return new PrismaClient({ adapter });
}

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.__kitchenPrisma) {
    globalForPrisma.__kitchenPrisma = crearPrismaClient();
  }
  return globalForPrisma.__kitchenPrisma;
}

export const prisma: PrismaClient = getPrisma();
