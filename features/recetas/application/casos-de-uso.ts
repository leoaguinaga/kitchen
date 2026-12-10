import { randomBytes } from "node:crypto";
import {
  asegurarRol,
  ErrorDominio,
  type Ctx,
  type Reloj,
} from "@/shared/kernel";
import type {
  CalculoProduccionDTO,
  ConfirmarProduccionInput,
  GuardarRecetaInput,
  OrdenProduccionDTO,
  RecetaDetalleDTO,
  RecetaResumenDTO,
} from "../api/tipos";
import {
  aResumenReceta,
  calcularPlanProduccion,
  construirDetalleRecetaConCostos,
  sanitizarOrdenPorRol,
  type InsumoStockCosto,
} from "../domain/costeo";
import type {
  PuertoAlmacenParaRecetas,
  RecetasRepositorio,
} from "./puertos";

async function cargarMapaInsumos(
  ctx: Ctx,
  almacen: PuertoAlmacenParaRecetas,
): Promise<Map<string, InsumoStockCosto>> {
  const insumos = await almacen.obtenerInsumosConCostos(ctx);
  return new Map(
    insumos.map((i) => [
      i.id,
      {
        id: i.id,
        nombre: i.nombre,
        unidad: i.unidad,
        stockActual: i.stockActual,
        costoPromedioUnitario: i.costoPromedioUnitario,
        lotesPrecioPendiente: i.lotesPrecioPendiente,
      },
    ]),
  );
}

export async function listarRecetasConCostos(
  ctx: Ctx,
  deps: {
    readonly repo: RecetasRepositorio;
    readonly almacen: PuertoAlmacenParaRecetas;
    readonly soloActivas?: boolean;
  },
): Promise<RecetaResumenDTO[]> {
  const [recetas, mapa] = await Promise.all([
    deps.repo.listarRecetasBase(deps.soloActivas),
    cargarMapaInsumos(ctx, deps.almacen),
  ]);

  return recetas.map((r) =>
    aResumenReceta(construirDetalleRecetaConCostos(r, mapa, ctx.rol)),
  );
}

export async function obtenerDetalleRecetaConCostos(
  ctx: Ctx,
  recetaId: string,
  deps: {
    readonly repo: RecetasRepositorio;
    readonly almacen: PuertoAlmacenParaRecetas;
  },
): Promise<RecetaDetalleDTO | null> {
  const [receta, mapa] = await Promise.all([
    deps.repo.obtenerRecetaBase(recetaId),
    cargarMapaInsumos(ctx, deps.almacen),
  ]);
  if (!receta) return null;
  return construirDetalleRecetaConCostos(receta, mapa, ctx.rol);
}

export async function guardarReceta(
  ctx: Ctx,
  input: GuardarRecetaInput,
  deps: {
    readonly repo: RecetasRepositorio;
    readonly almacen: PuertoAlmacenParaRecetas;
  },
): Promise<RecetaDetalleDTO> {
  asegurarRol(ctx, ["DUENO", "SUPERVISOR"]);

  const nombre = input.nombre.trim();
  if (nombre.length < 2) {
    throw ErrorDominio.validacion("Ingresa un nombre válido para la receta.");
  }
  if (!Number.isInteger(input.rendimientoUnidades) || input.rendimientoUnidades <= 0) {
    throw ErrorDominio.validacion("El rendimiento debe ser un entero mayor a cero.");
  }
  if (input.ingredientes.length === 0) {
    throw ErrorDominio.validacion("Agrega al menos un insumo a la receta.");
  }

  const mapa = await cargarMapaInsumos(ctx, deps.almacen);
  const vistos = new Set<string>();
  for (const ing of input.ingredientes) {
    if (!mapa.has(ing.insumoId)) {
      throw ErrorDominio.noEncontrado(
        `El insumo ${ing.insumoId} no existe en almacén.`,
      );
    }
    if (vistos.has(ing.insumoId)) {
      throw ErrorDominio.validacion(
        "No repitas el mismo insumo dos veces en la receta.",
      );
    }
    vistos.add(ing.insumoId);
    if (!Number.isInteger(ing.cantidad) || ing.cantidad <= 0) {
      throw ErrorDominio.validacion(
        "Las cantidades de insumos deben ser enteros mayores a cero.",
      );
    }
  }

  const guardada = await deps.repo.guardarReceta({
    ...input,
    nombre,
    codigo: input.codigo?.trim() || undefined,
    descripcion: input.descripcion?.trim() || undefined,
    unidadRendimiento: input.unidadRendimiento.trim() || "unidad",
    mermaPct: Math.max(0, Math.min(80, input.mermaPct ?? 0)),
  });

  return construirDetalleRecetaConCostos(guardada, mapa, ctx.rol);
}

export async function calcularProduccionReceta(
  ctx: Ctx,
  params: { readonly recetaId: string; readonly cantidadAProducir: number },
  deps: {
    readonly repo: RecetasRepositorio;
    readonly almacen: PuertoAlmacenParaRecetas;
  },
): Promise<CalculoProduccionDTO> {
  const [receta, mapa] = await Promise.all([
    deps.repo.obtenerRecetaBase(params.recetaId),
    cargarMapaInsumos(ctx, deps.almacen),
  ]);
  if (!receta) {
    throw ErrorDominio.noEncontrado("No se encontró la receta seleccionada.");
  }

  return calcularPlanProduccion({
    receta,
    cantidadAProducir: params.cantidadAProducir,
    mapaInsumos: mapa,
    rol: ctx.rol,
  });
}

export async function confirmarProduccion(
  ctx: Ctx,
  input: ConfirmarProduccionInput,
  deps: {
    readonly repo: RecetasRepositorio;
    readonly almacen: PuertoAlmacenParaRecetas;
    readonly reloj: Reloj;
    readonly generarCodigo?: (fecha: Date) => string;
  },
): Promise<OrdenProduccionDTO> {
  const [receta, mapa] = await Promise.all([
    deps.repo.obtenerRecetaBase(input.recetaId),
    cargarMapaInsumos(ctx, deps.almacen),
  ]);
  if (!receta || !receta.activa) {
    throw ErrorDominio.noEncontrado("La receta no existe o está inactiva.");
  }

  // Calculamos con rol DUENO internamente para conservar costo teórico exacto en la BD
  const calculoCompleto = calcularPlanProduccion({
    receta,
    cantidadAProducir: input.cantidadAProducir,
    mapaInsumos: mapa,
    rol: "DUENO",
  });

  if (!calculoCompleto.puedeProducir) {
    const faltantes = calculoCompleto.insumos
      .filter((i) => !i.suficiente)
      .map((i) => `${i.insumoNombre} (falta ${i.faltante} ${i.unidad})`);
    throw new ErrorDominio(
      "STOCK_INSUFICIENTE",
      `Stock insuficiente para producir ${input.cantidadAProducir} ${receta.unidadRendimiento}: ${faltantes.join(", ")}.`,
      { faltantes },
    );
  }

  const confirmadaEn = deps.reloj.ahora();
  const codigo = deps.generarCodigo
    ? deps.generarCodigo(confirmadaEn)
    : `OP-${confirmadaEn.toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(2).toString("hex").toUpperCase()}`;

  const consumoAlmacen = await deps.almacen.consumirInsumosParaProduccion(
    ctx,
    calculoCompleto.insumos.map((i) => ({
      insumoId: i.insumoId,
      cantidad: i.cantidadNecesaria,
    })),
    codigo,
    `Producción ${codigo}: ${input.cantidadAProducir} ${receta.unidadRendimiento} de ${receta.nombre}`,
  );

  const consumosPlanos = consumoAlmacen.detalle.flatMap((d) =>
    d.consumos.map((c) => ({
      insumoId: d.insumoId,
      loteId: c.loteId,
      codigoLote: c.codigoLote,
      cantidadConsumida: c.cantidadConsumida,
      costoUnitario: c.costoUnitario,
      costoSubtotal: c.costoSubtotal,
    })),
  );

  const orden = await deps.repo.crearOrdenProduccion({
    codigo,
    recetaId: receta.id,
    usuarioId: ctx.usuarioId,
    cantidadProducida: input.cantidadAProducir,
    costoTeoricoTotal: calculoCompleto.costoTeoricoTotal ?? 0,
    costoRealTotal: consumoAlmacen.costoRealTotal,
    tienePreciosPendientes:
      calculoCompleto.tienePreciosPendientes ||
      consumoAlmacen.tienePrecioPendiente,
    notas: input.notas?.trim() || null,
    confirmadaEn,
    consumos: consumosPlanos,
  });

  return sanitizarOrdenPorRol(orden, ctx.rol);
}
