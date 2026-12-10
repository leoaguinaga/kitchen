import "server-only";
import { ErrorDominio } from "@/shared/kernel";
import { aplicarAislamientoEmpresa } from "./aislamiento";
import { Prisma, type PrismaClient } from "./generated/client";
import { getPrisma } from "./prisma";

export { aplicarAislamientoEmpresa } from "./aislamiento";

export function crearExtensionEmpresa(empresaId: string) {
  if (!empresaId || empresaId.trim() === "") {
    throw ErrorDominio.noAutorizado("empresaId es obligatorio para dbEmpresa().");
  }

  return Prisma.defineExtension({
    name: "aislamiento-empresa",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const scopedArgs = aplicarAislamientoEmpresa(
            model,
            operation,
            args as Record<string, unknown> | undefined,
            empresaId,
          );
          return query(scopedArgs);
        },
      },
    },
  });
}

/**
 * Devuelve un cliente Prisma aislado a una sola empresa.
 * Todos los repositorios de features deben usar `dbEmpresa(ctx.empresaId)`.
 */
export function dbEmpresa(
  empresaId: string,
  cliente: PrismaClient = getPrisma(),
) {
  return cliente.$extends(crearExtensionEmpresa(empresaId));
}

export type DbEmpresa = ReturnType<typeof dbEmpresa>;
