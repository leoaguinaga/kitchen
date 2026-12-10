import "server-only";
import {
  consumirInsumosParaProduccion,
  obtenerInsumosConCostos,
} from "@/features/almacen";
import { requireSesion } from "@/shared/auth";
import {
  calcularProduccionReceta,
  listarRecetasConCostos,
  obtenerDetalleRecetaConCostos,
} from "../application/casos-de-uso";
import type { PuertoAlmacenParaRecetas } from "../application/puertos";
import { sanitizarOrdenPorRol } from "../domain/costeo";
import { crearRecetasRepoPrisma } from "../infrastructure/recetas-repo-prisma";
import type {
  CalculoProduccionDTO,
  OrdenProduccionDTO,
  RecetaDetalleDTO,
  RecetaResumenDTO,
} from "./tipos";

const puertoAlmacen: PuertoAlmacenParaRecetas = {
  obtenerInsumosConCostos,
  consumirInsumosParaProduccion,
};

export async function listarRecetas(filtros?: {
  readonly soloActivas?: boolean;
}): Promise<RecetaResumenDTO[]> {
  const ctx = await requireSesion();
  return listarRecetasConCostos(ctx, {
    repo: crearRecetasRepoPrisma(ctx.empresaId),
    almacen: puertoAlmacen,
    soloActivas: filtros?.soloActivas,
  });
}

export async function obtenerDetalleReceta(
  recetaId: string,
): Promise<RecetaDetalleDTO | null> {
  const ctx = await requireSesion();
  return obtenerDetalleRecetaConCostos(ctx, recetaId, {
    repo: crearRecetasRepoPrisma(ctx.empresaId),
    almacen: puertoAlmacen,
  });
}

export async function calcularProduccion(params: {
  readonly recetaId: string;
  readonly cantidadAProducir: number;
}): Promise<CalculoProduccionDTO> {
  const ctx = await requireSesion();
  return calcularProduccionReceta(ctx, params, {
    repo: crearRecetasRepoPrisma(ctx.empresaId),
    almacen: puertoAlmacen,
  });
}

export async function listarOrdenesProduccion(): Promise<OrdenProduccionDTO[]> {
  const ctx = await requireSesion();
  const repo = crearRecetasRepoPrisma(ctx.empresaId);
  const ordenes = await repo.listarOrdenesProduccion();
  return ordenes.map((o) => sanitizarOrdenPorRol(o, ctx.rol));
}

export async function obtenerDetalleOrdenProduccion(
  ordenId: string,
): Promise<OrdenProduccionDTO | null> {
  const ctx = await requireSesion();
  const repo = crearRecetasRepoPrisma(ctx.empresaId);
  const orden = await repo.obtenerOrdenProduccion(ordenId);
  return orden ? sanitizarOrdenPorRol(orden, ctx.rol) : null;
}
