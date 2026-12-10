import { ErrorDominio } from "@/shared/kernel";

type RecordAny = Record<string, unknown>;

const MODELOS_SIN_EMPRESA_DIRECTA = new Set([
  "Empresa",
  "Session",
  "Account",
  "Verification",
]);

const OPERACIONES_WHERE_UNICO = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "update",
  "delete",
  "upsert",
]);

const OPERACIONES_WHERE_GENERAL = new Set([
  "findMany",
  "findFirst",
  "findFirstOrThrow",
  "count",
  "aggregate",
  "groupBy",
  "updateMany",
  "updateManyAndReturn",
  "deleteMany",
]);

const OPERACIONES_CREATE = new Set([
  "create",
  "createMany",
  "createManyAndReturn",
]);

const OPERACIONES_UPDATE = new Set([
  "update",
  "updateMany",
  "updateManyAndReturn",
]);

function esObjeto(valor: unknown): valor is RecordAny {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function inyectarEmpresaEnData(data: unknown, empresaId: string): unknown {
  if (Array.isArray(data)) {
    return data.map((item) => inyectarEmpresaEnData(item, empresaId));
  }
  if (!esObjeto(data)) {
    return data;
  }
  const copia: RecordAny = { ...data };
  delete copia.empresa;
  copia.empresaId = empresaId;
  return copia;
}

function limpiarEmpresaEnUpdate(data: unknown): unknown {
  if (!esObjeto(data)) {
    return data;
  }
  const copia: RecordAny = { ...data };
  delete copia.empresaId;
  delete copia.empresa;
  return copia;
}

function combinarWhere(
  where: unknown,
  filtro: RecordAny,
  esUnico: boolean,
): RecordAny {
  if (!esObjeto(where) || Object.keys(where).length === 0) {
    return { ...filtro };
  }
  if (esUnico) {
    return { ...where, ...filtro };
  }
  return { AND: [where, filtro] };
}

/**
 * Aplica aislamiento por empresa a los argumentos de una consulta Prisma.
 * Función pura para pruebas unitarias directas sin base de datos.
 */
export function aplicarAislamientoEmpresa(
  model: string,
  operation: string,
  args: RecordAny | undefined,
  empresaId: string,
): RecordAny {
  if (!empresaId || empresaId.trim() === "") {
    throw ErrorDominio.noAutorizado(
      "empresaId es obligatorio para consultar datos.",
    );
  }

  const nextArgs: RecordAny = args ? { ...args } : {};

  if (model === "Empresa") {
    if (
      OPERACIONES_CREATE.has(operation) ||
      operation === "delete" ||
      operation === "deleteMany" ||
      operation === "upsert"
    ) {
      throw ErrorDominio.noAutorizado(
        `Operación '${operation}' sobre Empresa no permitida en contexto de empresa.`,
      );
    }
    if (OPERACIONES_WHERE_UNICO.has(operation)) {
      nextArgs.where = {
        ...(esObjeto(nextArgs.where) ? nextArgs.where : {}),
        id: empresaId,
      };
    } else if (OPERACIONES_WHERE_GENERAL.has(operation)) {
      nextArgs.where = combinarWhere(nextArgs.where, { id: empresaId }, false);
    }
    if (OPERACIONES_UPDATE.has(operation) && nextArgs.data !== undefined) {
      const data = esObjeto(nextArgs.data)
        ? { ...nextArgs.data }
        : nextArgs.data;
      if (esObjeto(data)) {
        delete data.id;
      }
      nextArgs.data = data;
    }
    return nextArgs;
  }

  if (model === "Verification") {
    throw ErrorDominio.noAutorizado(
      "El modelo Verification no es accesible mediante dbEmpresa.",
    );
  }

  if (model === "Session" || model === "Account") {
    if (
      OPERACIONES_CREATE.has(operation) ||
      OPERACIONES_UPDATE.has(operation) ||
      operation === "upsert"
    ) {
      throw ErrorDominio.noAutorizado(
        `Operación '${operation}' sobre ${model} debe ejecutarse a través de Better Auth.`,
      );
    }
    const esUnico = OPERACIONES_WHERE_UNICO.has(operation);
    nextArgs.where = combinarWhere(
      nextArgs.where,
      { user: { empresaId } },
      esUnico,
    );
    return nextArgs;
  }

  // Fail-closed: cualquier otro modelo del dominio pertenece a una empresa.
  if (!MODELOS_SIN_EMPRESA_DIRECTA.has(model)) {
    if (OPERACIONES_WHERE_UNICO.has(operation)) {
      nextArgs.where = combinarWhere(nextArgs.where, { empresaId }, true);
    } else if (OPERACIONES_WHERE_GENERAL.has(operation)) {
      nextArgs.where = combinarWhere(nextArgs.where, { empresaId }, false);
    }

    if (OPERACIONES_CREATE.has(operation) && nextArgs.data !== undefined) {
      nextArgs.data = inyectarEmpresaEnData(nextArgs.data, empresaId);
    }

    if (OPERACIONES_UPDATE.has(operation) && nextArgs.data !== undefined) {
      nextArgs.data = limpiarEmpresaEnUpdate(nextArgs.data);
    }

    if (operation === "upsert") {
      if (nextArgs.create !== undefined) {
        nextArgs.create = inyectarEmpresaEnData(nextArgs.create, empresaId);
      }
      if (nextArgs.update !== undefined) {
        nextArgs.update = limpiarEmpresaEnUpdate(nextArgs.update);
      }
    }
  }

  return nextArgs;
}
