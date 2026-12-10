import "server-only";
import type { UnidadInsumo } from "@/features/almacen";
import { dbEmpresa, Prisma, prisma } from "@/shared/db";
import { ErrorDominio } from "@/shared/kernel";
import type { OrdenProduccionDTO } from "../api/tipos";
import type { RecetasRepositorio } from "../application/puertos";
import {
  calcularVariacionCostoPct,
  type RecetaBase,
} from "../domain/costeo";

function mapRecetaBase(r: {
  id: string;
  nombre: string;
  codigo: string | null;
  descripcion: string | null;
  rendimientoUnidades: number;
  unidadRendimiento: string;
  mermaPct: Prisma.Decimal;
  precioVenta: Prisma.Decimal | null;
  activa: boolean;
  ingredientes: { id: string; insumoId: string; cantidad: number }[];
}): RecetaBase {
  return {
    id: r.id,
    nombre: r.nombre,
    codigo: r.codigo,
    descripcion: r.descripcion,
    rendimientoUnidades: r.rendimientoUnidades,
    unidadRendimiento: r.unidadRendimiento,
    mermaPct: Number(r.mermaPct),
    precioVenta: r.precioVenta !== null ? Number(r.precioVenta) : null,
    activa: r.activa,
    ingredientes: r.ingredientes.map((i) => ({
      id: i.id,
      insumoId: i.insumoId,
      cantidad: i.cantidad,
    })),
  };
}

function mapOrden(o: {
  id: string;
  codigo: string;
  recetaId: string;
  receta: { nombre: string; unidadRendimiento: string };
  cantidadProducida: number;
  costoTeoricoTotal: Prisma.Decimal | null;
  costoRealTotal: Prisma.Decimal | null;
  tienePreciosPendientes: boolean;
  notas: string | null;
  usuario: { name: string };
  confirmadaEn: Date;
  consumos: {
    id: string;
    insumoId: string;
    insumo: { nombre: string; unidad: string };
    loteId: string;
    codigoLote: string;
    cantidadConsumida: number;
    costoUnitario: Prisma.Decimal | null;
    costoSubtotal: Prisma.Decimal | null;
  }[];
}): OrdenProduccionDTO {
  const costoTeorico =
    o.costoTeoricoTotal !== null ? Number(o.costoTeoricoTotal) : null;
  const costoReal =
    o.costoRealTotal !== null ? Number(o.costoRealTotal) : null;
  const costoRealUnitario =
    costoReal !== null && o.cantidadProducida > 0
      ? Math.round((costoReal / o.cantidadProducida + Number.EPSILON) * 100) /
        100
      : null;

  return {
    id: o.id,
    codigo: o.codigo,
    recetaId: o.recetaId,
    recetaNombre: o.receta.nombre,
    cantidadProducida: o.cantidadProducida,
    unidadRendimiento: o.receta.unidadRendimiento,
    costoTeoricoTotal: costoTeorico,
    costoRealTotal: costoReal,
    costoRealUnitario,
    variacionCostoPct: calcularVariacionCostoPct(costoTeorico, costoReal),
    tienePreciosPendientes: o.tienePreciosPendientes,
    notas: o.notas,
    operarioNombre: o.usuario.name,
    confirmadaEn: o.confirmadaEn.toISOString(),
    consumos: o.consumos.map((c) => ({
      id: c.id,
      insumoId: c.insumoId,
      insumoNombre: c.insumo.nombre,
      unidad: c.insumo.unidad as UnidadInsumo,
      loteId: c.loteId,
      codigoLote: c.codigoLote,
      cantidadConsumida: c.cantidadConsumida,
      costoUnitario: c.costoUnitario !== null ? Number(c.costoUnitario) : null,
      costoSubtotal: c.costoSubtotal !== null ? Number(c.costoSubtotal) : null,
    })),
  };
}

export function crearRecetasRepoPrisma(empresaId: string): RecetasRepositorio {
  const db = dbEmpresa(empresaId);

  return {
    async listarRecetasBase(soloActivas): Promise<RecetaBase[]> {
      const filas = await db.receta.findMany({
        where: soloActivas ? { activa: true } : undefined,
        orderBy: [{ activa: "desc" }, { nombre: "asc" }],
        include: {
          ingredientes: {
            select: { id: true, insumoId: true, cantidad: true },
            orderBy: { creadoEn: "asc" },
          },
        },
      });
      return filas.map(mapRecetaBase);
    },

    async obtenerRecetaBase(recetaId): Promise<RecetaBase | null> {
      const fila = await db.receta.findUnique({
        where: { id: recetaId },
        include: {
          ingredientes: {
            select: { id: true, insumoId: true, cantidad: true },
            orderBy: { creadoEn: "asc" },
          },
        },
      });
      return fila ? mapRecetaBase(fila) : null;
    },

    async guardarReceta(input): Promise<RecetaBase> {
      try {
        const guardada = await prisma.$transaction(async (tx) => {
          if (input.recetaId) {
            const existe = await tx.receta.findUnique({
              where: { id: input.recetaId, empresaId },
              select: { id: true },
            });
            if (!existe) {
              throw ErrorDominio.noEncontrado("No se encontró la receta.");
            }

            await tx.recetaInsumo.deleteMany({
              where: { recetaId: input.recetaId, empresaId },
            });

            return tx.receta.update({
              where: { id: input.recetaId, empresaId },
              data: {
                nombre: input.nombre,
                codigo: input.codigo ?? null,
                descripcion: input.descripcion ?? null,
                rendimientoUnidades: input.rendimientoUnidades,
                unidadRendimiento: input.unidadRendimiento,
                mermaPct: new Prisma.Decimal(input.mermaPct ?? 0),
                precioVenta:
                  input.precioVenta != null
                    ? new Prisma.Decimal(input.precioVenta)
                    : null,
                ...(input.activa !== undefined ? { activa: input.activa } : {}),
                ingredientes: {
                  create: input.ingredientes.map((ing) => ({
                    empresaId,
                    insumoId: ing.insumoId,
                    cantidad: ing.cantidad,
                  })),
                },
              },
              include: {
                ingredientes: {
                  select: { id: true, insumoId: true, cantidad: true },
                },
              },
            });
          }

          return tx.receta.create({
            data: {
              empresaId,
              nombre: input.nombre,
              codigo: input.codigo ?? null,
              descripcion: input.descripcion ?? null,
              rendimientoUnidades: input.rendimientoUnidades,
              unidadRendimiento: input.unidadRendimiento,
              mermaPct: new Prisma.Decimal(input.mermaPct ?? 0),
              precioVenta:
                input.precioVenta != null
                  ? new Prisma.Decimal(input.precioVenta)
                  : null,
              activa: input.activa ?? true,
              ingredientes: {
                create: input.ingredientes.map((ing) => ({
                  empresaId,
                  insumoId: ing.insumoId,
                  cantidad: ing.cantidad,
                })),
              },
            },
            include: {
              ingredientes: {
                select: { id: true, insumoId: true, cantidad: true },
              },
            },
          });
        });

        return mapRecetaBase(guardada);
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          throw ErrorDominio.conflicto("Ya existe una receta con ese nombre.");
        }
        throw error;
      }
    },

    async crearOrdenProduccion(datos): Promise<OrdenProduccionDTO> {
      const creada = await prisma.$transaction(async (tx) => {
        const orden = await tx.ordenProduccion.create({
          data: {
            empresaId,
            codigo: datos.codigo,
            recetaId: datos.recetaId,
            usuarioId: datos.usuarioId,
            cantidadProducida: datos.cantidadProducida,
            costoTeoricoTotal: new Prisma.Decimal(datos.costoTeoricoTotal),
            costoRealTotal: new Prisma.Decimal(datos.costoRealTotal),
            tienePreciosPendientes: datos.tienePreciosPendientes,
            notas: datos.notas,
            confirmadaEn: datos.confirmadaEn,
            consumos: {
              create: datos.consumos.map((c) => ({
                empresaId,
                insumoId: c.insumoId,
                loteId: c.loteId,
                codigoLote: c.codigoLote,
                cantidadConsumida: c.cantidadConsumida,
                costoUnitario:
                  c.costoUnitario !== null
                    ? new Prisma.Decimal(c.costoUnitario)
                    : null,
                costoSubtotal:
                  c.costoSubtotal !== null
                    ? new Prisma.Decimal(c.costoSubtotal)
                    : null,
              })),
            },
          },
          include: {
            receta: { select: { nombre: true, unidadRendimiento: true } },
            usuario: { select: { name: true } },
            consumos: {
              include: { insumo: { select: { nombre: true, unidad: true } } },
            },
          },
        });

        await tx.auditoria.create({
          data: {
            empresaId,
            usuarioId: datos.usuarioId,
            accion: "PRODUCCION_CONFIRMADA",
            entidad: "OrdenProduccion",
            entidadId: orden.id,
            detalle: {
              codigo: orden.codigo,
              recetaId: datos.recetaId,
              cantidadProducida: datos.cantidadProducida,
              costoTeoricoTotal: datos.costoTeoricoTotal,
              costoRealTotal: datos.costoRealTotal,
            },
          },
        });

        return orden;
      });

      return mapOrden(creada);
    },

    async listarOrdenesProduccion(): Promise<OrdenProduccionDTO[]> {
      const filas = await db.ordenProduccion.findMany({
        orderBy: { confirmadaEn: "desc" },
        take: 100,
        include: {
          receta: { select: { nombre: true, unidadRendimiento: true } },
          usuario: { select: { name: true } },
          consumos: {
            include: { insumo: { select: { nombre: true, unidad: true } } },
          },
        },
      });
      return filas.map(mapOrden);
    },

    async obtenerOrdenProduccion(ordenId): Promise<OrdenProduccionDTO | null> {
      const fila = await db.ordenProduccion.findUnique({
        where: { id: ordenId },
        include: {
          receta: { select: { nombre: true, unidadRendimiento: true } },
          usuario: { select: { name: true } },
          consumos: {
            include: { insumo: { select: { nombre: true, unidad: true } } },
          },
        },
      });
      return fila ? mapOrden(fila) : null;
    },
  };
}
