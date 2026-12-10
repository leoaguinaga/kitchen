import {
  asegurarRol,
  ErrorDominio,
  type Ctx,
  type Reloj,
} from "@/shared/kernel";
import type {
  ActualizarInsumoInput,
  AjusteInventarioDTO,
  CompletarPrecioLoteInput,
  CrearInsumoInput,
  InsumoResumenDTO,
  LoteDTO,
  RegistrarIngresoInput,
  RegistrarSalidaInput,
  ResolverAjusteInventarioInput,
  ResultadoSalidaFefoDTO,
  SolicitarAjusteInventarioInput,
} from "../api/tipos";
import { evaluarAjusteInventario } from "../domain/ajuste";
import { calcularPrecioUnitario } from "../domain/costos";
import { planificarConsumoFEFO } from "../domain/fefo";
import type { AlmacenRepositorio } from "./puertos";

export async function crearInsumo(
  ctx: Ctx,
  input: CrearInsumoInput,
  deps: { readonly repo: AlmacenRepositorio },
): Promise<InsumoResumenDTO> {
  asegurarRol(ctx, ["DUENO", "SUPERVISOR"]);
  const nombre = input.nombre.trim();
  if (nombre.length < 2) {
    throw ErrorDominio.validacion("Ingresa un nombre válido para el insumo.");
  }

  return deps.repo.crearInsumo({
    nombre,
    categoria: input.categoria?.trim() || null,
    unidad: input.unidad,
    stockMinimo: Math.max(0, Math.round(input.stockMinimo ?? 0)),
  });
}

export async function actualizarInsumo(
  ctx: Ctx,
  input: ActualizarInsumoInput,
  deps: { readonly repo: AlmacenRepositorio },
): Promise<InsumoResumenDTO> {
  asegurarRol(ctx, ["DUENO", "SUPERVISOR"]);
  const existente = await deps.repo.obtenerInsumoBase(input.insumoId);
  if (!existente) {
    throw ErrorDominio.noEncontrado("No se encontró el insumo.");
  }

  return deps.repo.actualizarInsumo({
    insumoId: input.insumoId,
    nombre: input.nombre.trim(),
    categoria: input.categoria?.trim() || null,
    stockMinimo: Math.max(0, Math.round(input.stockMinimo)),
    activo: input.activo,
  });
}

export async function registrarIngreso(
  ctx: Ctx,
  input: RegistrarIngresoInput,
  deps: { readonly repo: AlmacenRepositorio },
): Promise<LoteDTO> {
  const insumo = await deps.repo.obtenerInsumoBase(input.insumoId);
  if (!insumo || !insumo.activo) {
    throw ErrorDominio.noEncontrado("El insumo no existe o está inactivo.");
  }

  if (!Number.isInteger(input.cantidad) || input.cantidad <= 0) {
    throw ErrorDominio.validacion(
      "La cantidad ingresada debe ser un entero positivo.",
    );
  }

  const codigoLote = input.codigoLote.trim();
  if (codigoLote.length < 1) {
    throw ErrorDominio.validacion("Ingresa el código de lote.");
  }

  const precioPendiente =
    Boolean(input.precioPendiente) || input.precioTotal === undefined;
  let precioTotal: number | null = null;
  let precioUnitario: number | null = null;

  if (!precioPendiente && input.precioTotal !== undefined) {
    precioTotal = input.precioTotal;
    precioUnitario = calcularPrecioUnitario(input.precioTotal, input.cantidad);
  }

  const proveedorId = await deps.repo.asegurarProveedor({
    proveedorId: input.proveedorId,
    nombre: input.proveedorNombre,
    ruc: input.proveedorRuc ?? null,
  });

  const fechaVencimiento = input.fechaVencimiento
    ? new Date(`${input.fechaVencimiento}T23:59:59-05:00`)
    : null;
  if (fechaVencimiento && Number.isNaN(fechaVencimiento.getTime())) {
    throw ErrorDominio.validacion("Fecha de vencimiento inválida.");
  }

  return deps.repo.registrarIngresoConLote({
    insumoId: insumo.id,
    proveedorId,
    registroRecepcionId: input.registroRecepcionId ?? null,
    codigoLote,
    comprobante: input.comprobante?.trim() || null,
    cantidad: input.cantidad,
    fechaVencimiento,
    precioTotal,
    precioUnitario,
    precioPendiente,
    usuarioId: ctx.usuarioId,
  });
}

export async function completarPrecioLote(
  ctx: Ctx,
  input: CompletarPrecioLoteInput,
  deps: { readonly repo: AlmacenRepositorio },
): Promise<LoteDTO> {
  asegurarRol(ctx, ["DUENO", "SUPERVISOR"]);

  const lote = await deps.repo.obtenerLote(input.loteId);
  if (!lote) {
    throw ErrorDominio.noEncontrado("No se encontró el lote seleccionado.");
  }

  const precioUnitario = calcularPrecioUnitario(
    input.precioTotal,
    lote.cantidadInicial,
  );

  return deps.repo.completarPrecioLote({
    loteId: lote.id,
    precioTotal: input.precioTotal,
    precioUnitario,
    comprobante: input.comprobante?.trim() || lote.comprobante,
    usuarioId: ctx.usuarioId,
  });
}

export async function registrarSalidaFefo(
  ctx: Ctx,
  input: RegistrarSalidaInput,
  deps: {
    readonly repo: AlmacenRepositorio;
    readonly tipoMovimiento?: "SALIDA" | "PRODUCCION";
  },
): Promise<ResultadoSalidaFefoDTO> {
  const insumo = await deps.repo.obtenerInsumoBase(input.insumoId);
  if (!insumo) {
    throw ErrorDominio.noEncontrado("No se encontró el insumo.");
  }

  const lotes = await deps.repo.listarLotesDisponiblesInsumo(insumo.id);
  const plan = planificarConsumoFEFO(lotes, input.cantidad, insumo.nombre);

  await deps.repo.aplicarConsumosFefo({
    insumoId: insumo.id,
    tipo: deps.tipoMovimiento ?? "SALIDA",
    consumos: plan.consumos,
    motivo: input.motivo.trim(),
    referencia: input.referencia?.trim() || null,
    usuarioId: ctx.usuarioId,
  });

  return {
    insumoId: insumo.id,
    cantidadConsumida: input.cantidad,
    costoRealTotal: plan.costoRealTotal,
    tienePrecioPendiente: plan.tienePrecioPendiente,
    consumos: plan.consumos,
  };
}

export async function solicitarAjusteInventario(
  ctx: Ctx,
  input: SolicitarAjusteInventarioInput,
  deps: { readonly repo: AlmacenRepositorio; readonly reloj: Reloj },
): Promise<AjusteInventarioDTO> {
  asegurarRol(ctx, ["DUENO", "SUPERVISOR"]);

  const insumo = await deps.repo.obtenerInsumoBase(input.insumoId);
  if (!insumo) {
    throw ErrorDominio.noEncontrado("No se encontró el insumo.");
  }

  const motivo = input.motivo.trim();
  if (motivo.length < 5) {
    throw ErrorDominio.validacion("Explica el motivo del ajuste de inventario.");
  }

  const lotes = await deps.repo.listarLotesDisponiblesInsumo(insumo.id);
  const stockSistema = lotes.reduce((acc, l) => acc + l.cantidadDisponible, 0);
  const evaluacion = evaluarAjusteInventario(
    stockSistema,
    input.stockFisicoContado,
  );

  // Si excede 5 % requiere visto bueno del dueño; si el actor ya es dueño o es <= 5 %, se aplica directo.
  const aplicarInmediatamente =
    !evaluacion.requiereVistoBueno || ctx.rol === "DUENO";

  return deps.repo.crearAjuste({
    insumoId: insumo.id,
    usuarioId: ctx.usuarioId,
    stockSistema: evaluacion.stockSistema,
    stockFisico: evaluacion.stockFisico,
    diferencia: evaluacion.diferencia,
    porcentajeDiferencia: evaluacion.porcentajeDiferencia,
    requiereVistoBueno: evaluacion.requiereVistoBueno,
    aplicarInmediatamente,
    motivo,
    ahora: deps.reloj.ahora(),
  });
}

export async function resolverAjusteInventario(
  ctx: Ctx,
  input: ResolverAjusteInventarioInput,
  deps: { readonly repo: AlmacenRepositorio; readonly reloj: Reloj },
): Promise<AjusteInventarioDTO> {
  asegurarRol(
    ctx,
    ["DUENO"],
    "Solo el dueño puede aprobar o rechazar ajustes mayores al 5 %.",
  );

  const ajuste = await deps.repo.obtenerAjuste(input.ajusteId);
  if (!ajuste) {
    throw ErrorDominio.noEncontrado("No se encontró la solicitud de ajuste.");
  }
  if (ajuste.estado !== "PENDIENTE") {
    throw ErrorDominio.conflicto("Este ajuste ya fue resuelto.");
  }

  return deps.repo.resolverAjuste({
    ajusteId: ajuste.id,
    decision: input.decision,
    comentario: input.comentario?.trim() || null,
    usuarioId: ctx.usuarioId,
    ahora: deps.reloj.ahora(),
  });
}
