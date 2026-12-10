import "server-only";
import { requireSesion } from "@/shared/auth";
import { crearAlmacenRepoPrisma } from "../infrastructure/almacen-repo-prisma";
import type {
  AjusteInventarioDTO,
  FiltrosKardex,
  InsumoDetalleDTO,
  InsumoResumenDTO,
  LoteDTO,
  MovimientoKardexDTO,
  ProveedorDTO,
} from "./tipos";

export async function listarInsumos(filtros?: {
  readonly soloActivos?: boolean;
}): Promise<InsumoResumenDTO[]> {
  const ctx = await requireSesion();
  const repo = crearAlmacenRepoPrisma(ctx.empresaId);
  return repo.listarInsumos(filtros);
}

export async function obtenerDetalleInsumo(
  insumoId: string,
): Promise<InsumoDetalleDTO | null> {
  const ctx = await requireSesion();
  const repo = crearAlmacenRepoPrisma(ctx.empresaId);
  return repo.obtenerDetalleInsumo(insumoId);
}

export async function listarProveedores(): Promise<ProveedorDTO[]> {
  const ctx = await requireSesion();
  const repo = crearAlmacenRepoPrisma(ctx.empresaId);
  return repo.listarProveedores();
}

export async function listarLotesPrecioPendiente(): Promise<LoteDTO[]> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const repo = crearAlmacenRepoPrisma(ctx.empresaId);
  return repo.listarLotesPrecioPendiente();
}

export async function listarKardex(
  filtros?: FiltrosKardex,
): Promise<MovimientoKardexDTO[]> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const repo = crearAlmacenRepoPrisma(ctx.empresaId);
  return repo.listarKardex(filtros);
}

export async function listarAjustesInventario(filtros?: {
  readonly soloPendientes?: boolean;
}): Promise<AjusteInventarioDTO[]> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const repo = crearAlmacenRepoPrisma(ctx.empresaId);
  return repo.listarAjustes(filtros);
}
