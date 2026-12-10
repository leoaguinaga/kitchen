import "server-only";
import { dbEmpresa, Prisma, prisma } from "@/shared/db";
import { ErrorDominio } from "@/shared/kernel";
import type {
  AjusteInventarioDTO,
  EstadoAjusteInventario,
  FiltrosKardex,
  InsumoDetalleDTO,
  InsumoResumenDTO,
  LoteDTO,
  MovimientoKardexDTO,
  ProveedorDTO,
  TipoMovimientoAlmacen,
  UnidadInsumo,
} from "../api/tipos";
import type { AlmacenRepositorio } from "../application/puertos";
import {
  aPrecioPresentacion,
  calcularCostoPromedioPonderado,
  calcularUltimoPrecioYVariacion,
  obtenerPresentacion,
  redondear,
} from "../domain/costos";
import { planificarConsumoFEFO } from "../domain/fefo";

const DIAS_ALERTA_VENCIMIENTO = 7;

function mapearErrorPrisma(error: unknown, mensajeConflicto: string): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    throw ErrorDominio.conflicto(mensajeConflicto);
  }
  throw error;
}

function mapLote(l: {
  id: string;
  insumoId: string;
  insumo: { nombre: string; unidad: string };
  codigoLote: string;
  proveedorId: string | null;
  proveedor: { nombre: string } | null;
  comprobante: string | null;
  cantidadInicial: number;
  cantidadDisponible: number;
  fechaVencimiento: Date | null;
  precioTotal: Prisma.Decimal | null;
  precioUnitario: Prisma.Decimal | null;
  moneda: string;
  precioPendiente: boolean;
  registroRecepcionId: string | null;
  creadoEn: Date;
}): LoteDTO {
  const unidad = l.insumo.unidad as UnidadInsumo;
  const precioUnitario = l.precioUnitario !== null ? Number(l.precioUnitario) : null;
  return {
    id: l.id,
    insumoId: l.insumoId,
    insumoNombre: l.insumo.nombre,
    unidad,
    codigoLote: l.codigoLote,
    proveedorId: l.proveedorId,
    proveedorNombre: l.proveedor?.nombre ?? null,
    comprobante: l.comprobante,
    cantidadInicial: l.cantidadInicial,
    cantidadDisponible: l.cantidadDisponible,
    fechaVencimiento: l.fechaVencimiento?.toISOString().slice(0, 10) ?? null,
    precioTotal: l.precioTotal !== null ? Number(l.precioTotal) : null,
    precioUnitario,
    precioPresentacion: aPrecioPresentacion(precioUnitario, unidad),
    moneda: l.moneda,
    precioPendiente: l.precioPendiente,
    registroRecepcionId: l.registroRecepcionId,
    creadoEn: l.creadoEn.toISOString(),
  };
}

function construirResumenInsumo(
  insumo: {
    id: string;
    nombre: string;
    categoria: string | null;
    unidad: string;
    stockMinimo: number;
    activo: boolean;
    lotes: {
      cantidadDisponible: number;
      fechaVencimiento: Date | null;
      precioUnitario: Prisma.Decimal | null;
      precioPendiente: boolean;
      creadoEn: Date;
    }[];
  },
  ahora = new Date(),
): InsumoResumenDTO {
  const unidad = insumo.unidad as UnidadInsumo;
  const { unidadPresentacion } = obtenerPresentacion(unidad);
  const lotesActivos = insumo.lotes.filter((l) => l.cantidadDisponible > 0);
  const stockActual = lotesActivos.reduce((s, l) => s + l.cantidadDisponible, 0);
  const lotesPrecioPendiente = insumo.lotes.filter((l) => l.precioPendiente).length;

  const conVencimiento = lotesActivos
    .filter((l) => l.fechaVencimiento !== null)
    .sort(
      (a, b) =>
        a.fechaVencimiento!.getTime() - b.fechaVencimiento!.getTime(),
    );
  const proximoVencimientoDate = conVencimiento[0]?.fechaVencimiento ?? null;
  const limiteAlerta = new Date(
    ahora.getTime() + DIAS_ALERTA_VENCIMIENTO * 86_400_000,
  );
  const porVencer =
    proximoVencimientoDate !== null && proximoVencimientoDate <= limiteAlerta;

  const costoPromedioUnitario = calcularCostoPromedioPonderado(
    lotesActivos.map((l) => ({
      cantidadDisponible: l.cantidadDisponible,
      precioUnitario:
        l.precioUnitario !== null ? Number(l.precioUnitario) : null,
      precioPendiente: l.precioPendiente,
    })),
  );

  const ordenadosRecientes = [...insumo.lotes].sort(
    (a, b) => b.creadoEn.getTime() - a.creadoEn.getTime(),
  );
  const { ultimoUnitario, variacionPct } = calcularUltimoPrecioYVariacion(
    ordenadosRecientes.map((l) => ({
      precioUnitario:
        l.precioUnitario !== null ? Number(l.precioUnitario) : null,
      precioPendiente: l.precioPendiente,
    })),
  );

  return {
    id: insumo.id,
    nombre: insumo.nombre,
    categoria: insumo.categoria,
    unidad,
    stockActual,
    stockMinimo: insumo.stockMinimo,
    bajoStock: stockActual <= insumo.stockMinimo,
    lotesActivos: lotesActivos.length,
    lotesPrecioPendiente,
    proximoVencimiento:
      proximoVencimientoDate?.toISOString().slice(0, 10) ?? null,
    porVencer,
    costoPromedioUnitario,
    costoPromedioPresentacion: aPrecioPresentacion(
      costoPromedioUnitario,
      unidad,
    ),
    unidadPresentacion,
    ultimoPrecioPresentacion: aPrecioPresentacion(ultimoUnitario, unidad),
    variacionPrecioPct: variacionPct,
    activo: insumo.activo,
  };
}

function mapAjuste(a: {
  id: string;
  insumoId: string;
  insumo: { nombre: string; unidad: string };
  stockSistema: number;
  stockFisico: number;
  diferencia: number;
  porcentajeDiferencia: Prisma.Decimal;
  requiereVistoBueno: boolean;
  estado: string;
  motivo: string;
  solicitadoPor: { name: string };
  vistoBuenoPor: { name: string } | null;
  vistoBuenoEn: Date | null;
  comentarioVistoBueno: string | null;
  creadoEn: Date;
}): AjusteInventarioDTO {
  return {
    id: a.id,
    insumoId: a.insumoId,
    insumoNombre: a.insumo.nombre,
    unidad: a.insumo.unidad as UnidadInsumo,
    stockSistema: a.stockSistema,
    stockFisico: a.stockFisico,
    diferencia: a.diferencia,
    porcentajeDiferencia: Number(a.porcentajeDiferencia),
    requiereVistoBueno: a.requiereVistoBueno,
    estado: a.estado as EstadoAjusteInventario,
    motivo: a.motivo,
    solicitadoPorNombre: a.solicitadoPor.name,
    vistoBuenoPorNombre: a.vistoBuenoPor?.name ?? null,
    vistoBuenoEn: a.vistoBuenoEn?.toISOString() ?? null,
    comentarioVistoBueno: a.comentarioVistoBueno,
    creadoEn: a.creadoEn.toISOString(),
  };
}

async function aplicarDiferenciaStockEnTx(
  tx: Prisma.TransactionClient,
  params: {
    empresaId: string;
    insumoId: string;
    diferencia: number;
    motivo: string;
    referencia: string;
    usuarioId: string;
  },
) {
  const lotes = await tx.lote.findMany({
    where: {
      empresaId: params.empresaId,
      insumoId: params.insumoId,
      cantidadDisponible: { gt: 0 },
    },
    orderBy: [{ fechaVencimiento: "asc" }, { creadoEn: "asc" }],
  });

  const stockActual = lotes.reduce((s, l) => s + l.cantidadDisponible, 0);

  if (params.diferencia > 0) {
    // Ajuste positivo: crea lote de ajuste o suma al más reciente
    const saldoDespues = stockActual + params.diferencia;
    const loteAjuste = await tx.lote.create({
      data: {
        empresaId: params.empresaId,
        insumoId: params.insumoId,
        codigoLote: `AJ-${Date.now().toString().slice(-6)}`,
        cantidadInicial: params.diferencia,
        cantidadDisponible: params.diferencia,
        precioPendiente: true,
        moneda: "PEN",
      },
    });

    await tx.movimientoAlmacen.create({
      data: {
        empresaId: params.empresaId,
        insumoId: params.insumoId,
        loteId: loteAjuste.id,
        usuarioId: params.usuarioId,
        tipo: "AJUSTE",
        cantidad: params.diferencia,
        saldoDespues,
        motivo: params.motivo,
        referencia: params.referencia,
      },
    });
  } else {
    // Ajuste negativo: descuenta FEFO de los lotes disponibles
    const cantidadARestar = Math.min(Math.abs(params.diferencia), stockActual);
    if (cantidadARestar === 0) return;

    const plan = planificarConsumoFEFO(
      lotes.map((l) => ({
        id: l.id,
        codigoLote: l.codigoLote,
        cantidadDisponible: l.cantidadDisponible,
        fechaVencimiento: l.fechaVencimiento,
        precioUnitario:
          l.precioUnitario !== null ? Number(l.precioUnitario) : null,
        precioPendiente: l.precioPendiente,
        creadoEn: l.creadoEn,
      })),
      cantidadARestar,
    );

    let saldo = stockActual;
    for (const c of plan.consumos) {
      saldo -= c.cantidadConsumida;
      await tx.lote.update({
        where: { id: c.loteId, empresaId: params.empresaId },
        data: { cantidadDisponible: { decrement: c.cantidadConsumida } },
      });
      await tx.movimientoAlmacen.create({
        data: {
          empresaId: params.empresaId,
          insumoId: params.insumoId,
          loteId: c.loteId,
          usuarioId: params.usuarioId,
          tipo: "AJUSTE",
          cantidad: -c.cantidadConsumida,
          saldoDespues: saldo,
          costoUnitario:
            c.costoUnitario !== null ? new Prisma.Decimal(c.costoUnitario) : null,
          costoTotal:
            c.costoSubtotal !== null ? new Prisma.Decimal(c.costoSubtotal) : null,
          motivo: params.motivo,
          referencia: params.referencia,
        },
      });
    }
  }
}

export function crearAlmacenRepoPrisma(empresaId: string): AlmacenRepositorio {
  const db = dbEmpresa(empresaId);

  return {
    async listarInsumos(filtros): Promise<InsumoResumenDTO[]> {
      const filas = await db.insumo.findMany({
        where: filtros?.soloActivos ? { activo: true } : undefined,
        orderBy: [{ activo: "desc" }, { nombre: "asc" }],
        include: {
          lotes: {
            select: {
              cantidadDisponible: true,
              fechaVencimiento: true,
              precioUnitario: true,
              precioPendiente: true,
              creadoEn: true,
            },
          },
        },
      });
      return filas.map((f) => construirResumenInsumo(f));
    },

    async obtenerDetalleInsumo(insumoId): Promise<InsumoDetalleDTO | null> {
      const insumo = await db.insumo.findUnique({
        where: { id: insumoId },
        include: {
          lotes: {
            orderBy: { creadoEn: "desc" },
            include: {
              insumo: { select: { nombre: true, unidad: true } },
              proveedor: { select: { nombre: true } },
            },
          },
        },
      });
      if (!insumo) return null;

      const resumen = construirResumenInsumo(insumo);
      const lotes = insumo.lotes.map(mapLote);
      const historialPrecios = lotes
        .filter((l) => !l.precioPendiente && l.precioTotal !== null && l.precioPresentacion !== null)
        .map((l) => ({
          loteId: l.id,
          codigoLote: l.codigoLote,
          fecha: l.creadoEn,
          proveedorNombre: l.proveedorNombre,
          comprobante: l.comprobante,
          cantidadInicial: l.cantidadInicial,
          precioTotal: l.precioTotal!,
          precioPresentacion: l.precioPresentacion!,
          moneda: l.moneda,
        }));

      return {
        ...resumen,
        lotes,
        historialPrecios,
      };
    },

    async obtenerInsumoBase(insumoId) {
      const fila = await db.insumo.findUnique({
        where: { id: insumoId },
        select: { id: true, nombre: true, unidad: true, activo: true },
      });
      if (!fila) return null;
      return {
        id: fila.id,
        nombre: fila.nombre,
        unidad: fila.unidad as UnidadInsumo,
        activo: fila.activo,
      };
    },

    async crearInsumo(datos): Promise<InsumoResumenDTO> {
      try {
        const creado = await db.insumo.create({
          data: {
            empresaId,
            nombre: datos.nombre,
            categoria: datos.categoria,
            unidad: datos.unidad,
            stockMinimo: datos.stockMinimo,
          },
          include: {
            lotes: {
              select: {
                cantidadDisponible: true,
                fechaVencimiento: true,
                precioUnitario: true,
                precioPendiente: true,
                creadoEn: true,
              },
            },
          },
        });
        return construirResumenInsumo(creado);
      } catch (error) {
        mapearErrorPrisma(error, "Ya existe un insumo con ese nombre.");
      }
    },

    async actualizarInsumo(datos): Promise<InsumoResumenDTO> {
      try {
        const actualizado = await db.insumo.update({
          where: { id: datos.insumoId },
          data: {
            nombre: datos.nombre,
            categoria: datos.categoria,
            stockMinimo: datos.stockMinimo,
            ...(datos.activo !== undefined ? { activo: datos.activo } : {}),
          },
          include: {
            lotes: {
              select: {
                cantidadDisponible: true,
                fechaVencimiento: true,
                precioUnitario: true,
                precioPendiente: true,
                creadoEn: true,
              },
            },
          },
        });
        return construirResumenInsumo(actualizado);
      } catch (error) {
        mapearErrorPrisma(error, "Ya existe un insumo con ese nombre.");
      }
    },

    async listarProveedores(): Promise<ProveedorDTO[]> {
      return db.proveedor.findMany({
        where: { activo: true },
        orderBy: { nombre: "asc" },
        select: {
          id: true,
          nombre: true,
          ruc: true,
          telefono: true,
          activo: true,
        },
      });
    },

    async asegurarProveedor(datos): Promise<string | null> {
      if (datos.proveedorId) {
        const existente = await db.proveedor.findUnique({
          where: { id: datos.proveedorId },
          select: { id: true },
        });
        if (!existente) {
          throw ErrorDominio.noEncontrado("El proveedor seleccionado no existe.");
        }
        return existente.id;
      }

      const nombre = datos.nombre?.trim();
      if (!nombre) return null;

      const existentePorNombre = await db.proveedor.findFirst({
        where: { nombre: { equals: nombre, mode: "insensitive" } },
        select: { id: true },
      });
      if (existentePorNombre) return existentePorNombre.id;

      const nuevo = await db.proveedor.create({
        data: {
          empresaId,
          nombre,
          ruc: datos.ruc?.trim() || null,
        },
        select: { id: true },
      });
      return nuevo.id;
    },

    async listarLotesPrecioPendiente(): Promise<LoteDTO[]> {
      const filas = await db.lote.findMany({
        where: { precioPendiente: true },
        orderBy: { creadoEn: "desc" },
        include: {
          insumo: { select: { nombre: true, unidad: true } },
          proveedor: { select: { nombre: true } },
        },
      });
      return filas.map(mapLote);
    },

    async obtenerLote(loteId): Promise<LoteDTO | null> {
      const fila = await db.lote.findUnique({
        where: { id: loteId },
        include: {
          insumo: { select: { nombre: true, unidad: true } },
          proveedor: { select: { nombre: true } },
        },
      });
      return fila ? mapLote(fila) : null;
    },

    async listarLotesDisponiblesInsumo(insumoId) {
      const filas = await db.lote.findMany({
        where: { insumoId, cantidadDisponible: { gt: 0 } },
        orderBy: [{ fechaVencimiento: "asc" }, { creadoEn: "asc" }],
      });
      return filas.map((l) => ({
        id: l.id,
        codigoLote: l.codigoLote,
        cantidadDisponible: l.cantidadDisponible,
        fechaVencimiento: l.fechaVencimiento,
        precioUnitario:
          l.precioUnitario !== null ? Number(l.precioUnitario) : null,
        precioPendiente: l.precioPendiente,
        creadoEn: l.creadoEn,
      }));
    },

    async registrarIngresoConLote(datos): Promise<LoteDTO> {
      const creado = await prisma.$transaction(async (tx) => {
        const agg = await tx.lote.aggregate({
          where: { empresaId, insumoId: datos.insumoId, cantidadDisponible: { gt: 0 } },
          _sum: { cantidadDisponible: true },
        });
        const stockPrevio = agg._sum.cantidadDisponible ?? 0;

        const lote = await tx.lote.create({
          data: {
            empresaId,
            insumoId: datos.insumoId,
            proveedorId: datos.proveedorId,
            registroRecepcionId: datos.registroRecepcionId,
            codigoLote: datos.codigoLote,
            comprobante: datos.comprobante,
            cantidadInicial: datos.cantidad,
            cantidadDisponible: datos.cantidad,
            fechaVencimiento: datos.fechaVencimiento,
            precioTotal:
              datos.precioTotal !== null
                ? new Prisma.Decimal(redondear(datos.precioTotal, 2))
                : null,
            precioUnitario:
              datos.precioUnitario !== null
                ? new Prisma.Decimal(datos.precioUnitario)
                : null,
            moneda: "PEN",
            precioPendiente: datos.precioPendiente,
          },
          include: {
            insumo: { select: { nombre: true, unidad: true } },
            proveedor: { select: { nombre: true } },
          },
        });

        await tx.movimientoAlmacen.create({
          data: {
            empresaId,
            insumoId: datos.insumoId,
            loteId: lote.id,
            usuarioId: datos.usuarioId,
            tipo: "INGRESO",
            cantidad: datos.cantidad,
            saldoDespues: stockPrevio + datos.cantidad,
            costoUnitario:
              datos.precioUnitario !== null
                ? new Prisma.Decimal(datos.precioUnitario)
                : null,
            costoTotal:
              datos.precioTotal !== null
                ? new Prisma.Decimal(redondear(datos.precioTotal, 2))
                : null,
            motivo: datos.comprobante
              ? `Ingreso comprobante ${datos.comprobante}`
              : "Ingreso de almacén",
            referencia: datos.registroRecepcionId,
          },
        });

        await tx.auditoria.create({
          data: {
            empresaId,
            usuarioId: datos.usuarioId,
            accion: "ALMACEN_INGRESO",
            entidad: "Lote",
            entidadId: lote.id,
            detalle: {
              insumoId: datos.insumoId,
              codigoLote: datos.codigoLote,
              cantidad: datos.cantidad,
              precioPendiente: datos.precioPendiente,
            },
          },
        });

        return lote;
      });

      return mapLote(creado);
    },

    async completarPrecioLote(datos): Promise<LoteDTO> {
      const actualizado = await prisma.$transaction(async (tx) => {
        const lote = await tx.lote.update({
          where: { id: datos.loteId, empresaId },
          data: {
            precioTotal: new Prisma.Decimal(redondear(datos.precioTotal, 2)),
            precioUnitario: new Prisma.Decimal(datos.precioUnitario),
            comprobante: datos.comprobante,
            precioPendiente: false,
          },
          include: {
            insumo: { select: { nombre: true, unidad: true } },
            proveedor: { select: { nombre: true } },
          },
        });

        // Actualizar el costo en el movimiento original de ingreso si estaba vacío
        await tx.movimientoAlmacen.updateMany({
          where: { empresaId, loteId: lote.id, tipo: "INGRESO" },
          data: {
            costoUnitario: new Prisma.Decimal(datos.precioUnitario),
            costoTotal: new Prisma.Decimal(redondear(datos.precioTotal, 2)),
          },
        });

        await tx.auditoria.create({
          data: {
            empresaId,
            usuarioId: datos.usuarioId,
            accion: "ALMACEN_PRECIO_COMPLETADO",
            entidad: "Lote",
            entidadId: lote.id,
            detalle: {
              precioTotal: datos.precioTotal,
              precioUnitario: datos.precioUnitario,
              comprobante: datos.comprobante,
            },
          },
        });

        return lote;
      });

      return mapLote(actualizado);
    },

    async aplicarConsumosFefo(datos) {
      await prisma.$transaction(async (tx) => {
        const agg = await tx.lote.aggregate({
          where: { empresaId, insumoId: datos.insumoId, cantidadDisponible: { gt: 0 } },
          _sum: { cantidadDisponible: true },
        });
        let saldo = agg._sum.cantidadDisponible ?? 0;

        for (const consumo of datos.consumos) {
          const updated = await tx.lote.updateMany({
            where: {
              id: consumo.loteId,
              empresaId,
              cantidadDisponible: { gte: consumo.cantidadConsumida },
            },
            data: { cantidadDisponible: { decrement: consumo.cantidadConsumida } },
          });
          if (updated.count === 0) {
            throw new ErrorDominio(
              "STOCK_INSUFICIENTE",
              `El stock del lote ${consumo.codigoLote} cambió. Inténtalo de nuevo.`,
            );
          }

          saldo -= consumo.cantidadConsumida;
          await tx.movimientoAlmacen.create({
            data: {
              empresaId,
              insumoId: datos.insumoId,
              loteId: consumo.loteId,
              usuarioId: datos.usuarioId,
              tipo: datos.tipo,
              cantidad: -consumo.cantidadConsumida,
              saldoDespues: saldo,
              costoUnitario:
                consumo.costoUnitario !== null
                  ? new Prisma.Decimal(consumo.costoUnitario)
                  : null,
              costoTotal:
                consumo.costoSubtotal !== null
                  ? new Prisma.Decimal(consumo.costoSubtotal)
                  : null,
              motivo: datos.motivo,
              referencia: datos.referencia,
            },
          });
        }

        await tx.auditoria.create({
          data: {
            empresaId,
            usuarioId: datos.usuarioId,
            accion:
              datos.tipo === "PRODUCCION"
                ? "ALMACEN_CONSUMO_PRODUCCION"
                : "ALMACEN_SALIDA_FEFO",
            entidad: "Insumo",
            entidadId: datos.insumoId,
            detalle: {
              consumos: datos.consumos.map((c) => ({
                loteId: c.loteId,
                cantidad: c.cantidadConsumida,
                costoUnitario: c.costoUnitario,
              })),
              referencia: datos.referencia,
            },
          },
        });
      });
    },

    async listarKardex(filtros?: FiltrosKardex): Promise<MovimientoKardexDTO[]> {
      const filas = await db.movimientoAlmacen.findMany({
        where: {
          ...(filtros?.insumoId ? { insumoId: filtros.insumoId } : {}),
          ...(filtros?.tipo ? { tipo: filtros.tipo } : {}),
          ...(filtros?.desde || filtros?.hasta
            ? {
                creadoEn: {
                  ...(filtros.desde
                    ? { gte: new Date(`${filtros.desde}T00:00:00-05:00`) }
                    : {}),
                  ...(filtros.hasta
                    ? { lte: new Date(`${filtros.hasta}T23:59:59.999-05:00`) }
                    : {}),
                },
              }
            : {}),
        },
        orderBy: { creadoEn: "desc" },
        take: 250,
        include: {
          insumo: { select: { nombre: true, unidad: true } },
          lote: { select: { codigoLote: true } },
          usuario: { select: { name: true } },
        },
      });

      return filas.map((m) => ({
        id: m.id,
        insumoId: m.insumoId,
        insumoNombre: m.insumo.nombre,
        unidad: m.insumo.unidad as UnidadInsumo,
        loteId: m.loteId,
        codigoLote: m.lote?.codigoLote ?? null,
        tipo: m.tipo as TipoMovimientoAlmacen,
        cantidad: m.cantidad,
        saldoDespues: m.saldoDespues,
        costoUnitario: m.costoUnitario !== null ? Number(m.costoUnitario) : null,
        costoTotal: m.costoTotal !== null ? Number(m.costoTotal) : null,
        motivo: m.motivo,
        referencia: m.referencia,
        usuarioNombre: m.usuario.name,
        creadoEn: m.creadoEn.toISOString(),
      }));
    },

    async listarAjustes(filtros): Promise<AjusteInventarioDTO[]> {
      const filas = await db.ajusteInventario.findMany({
        where: filtros?.soloPendientes ? { estado: "PENDIENTE" } : undefined,
        orderBy: { creadoEn: "desc" },
        take: 100,
        include: {
          insumo: { select: { nombre: true, unidad: true } },
          solicitadoPor: { select: { name: true } },
          vistoBuenoPor: { select: { name: true } },
        },
      });
      return filas.map(mapAjuste);
    },

    async obtenerAjuste(ajusteId): Promise<AjusteInventarioDTO | null> {
      const fila = await db.ajusteInventario.findUnique({
        where: { id: ajusteId },
        include: {
          insumo: { select: { nombre: true, unidad: true } },
          solicitadoPor: { select: { name: true } },
          vistoBuenoPor: { select: { name: true } },
        },
      });
      return fila ? mapAjuste(fila) : null;
    },

    async crearAjuste(datos): Promise<AjusteInventarioDTO> {
      const creado = await prisma.$transaction(async (tx) => {
        const ajuste = await tx.ajusteInventario.create({
          data: {
            empresaId,
            insumoId: datos.insumoId,
            solicitadoPorId: datos.usuarioId,
            vistoBuenoPorId: datos.aplicarInmediatamente ? datos.usuarioId : null,
            vistoBuenoEn: datos.aplicarInmediatamente ? datos.ahora : null,
            stockSistema: datos.stockSistema,
            stockFisico: datos.stockFisico,
            diferencia: datos.diferencia,
            porcentajeDiferencia: new Prisma.Decimal(datos.porcentajeDiferencia),
            requiereVistoBueno: datos.requiereVistoBueno,
            estado: datos.aplicarInmediatamente ? "APROBADO" : "PENDIENTE",
            motivo: datos.motivo,
          },
          include: {
            insumo: { select: { nombre: true, unidad: true } },
            solicitadoPor: { select: { name: true } },
            vistoBuenoPor: { select: { name: true } },
          },
        });

        if (datos.aplicarInmediatamente) {
          await aplicarDiferenciaStockEnTx(tx, {
            empresaId,
            insumoId: datos.insumoId,
            diferencia: datos.diferencia,
            motivo: `Ajuste: ${datos.motivo}`,
            referencia: ajuste.id,
            usuarioId: datos.usuarioId,
          });
        }

        await tx.auditoria.create({
          data: {
            empresaId,
            usuarioId: datos.usuarioId,
            accion: datos.aplicarInmediatamente
              ? "ALMACEN_AJUSTE_APLICADO"
              : "ALMACEN_AJUSTE_SOLICITADO",
            entidad: "AjusteInventario",
            entidadId: ajuste.id,
            detalle: {
              insumoId: datos.insumoId,
              diferencia: datos.diferencia,
              porcentajeDiferencia: datos.porcentajeDiferencia,
              requiereVistoBueno: datos.requiereVistoBueno,
            },
          },
        });

        return ajuste;
      });

      return mapAjuste(creado);
    },

    async resolverAjuste(datos): Promise<AjusteInventarioDTO> {
      const resuelto = await prisma.$transaction(async (tx) => {
        const ajuste = await tx.ajusteInventario.update({
          where: { id: datos.ajusteId, empresaId },
          data: {
            estado: datos.decision,
            vistoBuenoPorId: datos.usuarioId,
            vistoBuenoEn: datos.ahora,
            comentarioVistoBueno: datos.comentario,
          },
          include: {
            insumo: { select: { nombre: true, unidad: true } },
            solicitadoPor: { select: { name: true } },
            vistoBuenoPor: { select: { name: true } },
          },
        });

        if (datos.decision === "APROBADO") {
          await aplicarDiferenciaStockEnTx(tx, {
            empresaId,
            insumoId: ajuste.insumoId,
            diferencia: ajuste.diferencia,
            motivo: `Ajuste aprobado: ${ajuste.motivo}`,
            referencia: ajuste.id,
            usuarioId: datos.usuarioId,
          });
        }

        await tx.auditoria.create({
          data: {
            empresaId,
            usuarioId: datos.usuarioId,
            accion: `ALMACEN_AJUSTE_${datos.decision}`,
            entidad: "AjusteInventario",
            entidadId: ajuste.id,
            detalle: {
              comentario: datos.comentario,
              diferencia: ajuste.diferencia,
            },
          },
        });

        return ajuste;
      });

      return mapAjuste(resuelto);
    },
  };
}
