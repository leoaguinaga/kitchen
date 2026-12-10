"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSesion } from "@/shared/auth";
import {
  actionError,
  actionOk,
  errorAActionResult,
  relojSistema,
  type ActionResult,
} from "@/shared/kernel";
import {
  actualizarInsumo,
  completarPrecioLote,
  crearInsumo,
  registrarIngreso,
  registrarSalidaFefo,
  resolverAjusteInventario,
  solicitarAjusteInventario,
} from "../application/casos-de-uso";
import { crearAlmacenRepoPrisma } from "../infrastructure/almacen-repo-prisma";
import {
  UNIDADES_INSUMO,
  type ActualizarInsumoInput,
  type AjusteInventarioDTO,
  type CompletarPrecioLoteInput,
  type CrearInsumoInput,
  type InsumoResumenDTO,
  type LoteDTO,
  type RegistrarIngresoInput,
  type RegistrarSalidaInput,
  type ResolverAjusteInventarioInput,
  type ResultadoSalidaFefoDTO,
  type SolicitarAjusteInventarioInput,
} from "./tipos";

const unidadSchema = z.enum(UNIDADES_INSUMO);

const crearInsumoSchema = z.object({
  nombre: z.string().trim().min(2, "Ingresa el nombre del insumo.").max(120),
  categoria: z.string().trim().max(80).optional(),
  unidad: unidadSchema,
  stockMinimo: z.number().int().min(0).optional(),
});

const actualizarInsumoSchema = z.object({
  insumoId: z.string().min(1),
  nombre: z.string().trim().min(2, "Ingresa el nombre del insumo.").max(120),
  categoria: z.string().trim().max(80).optional(),
  stockMinimo: z.number().int().min(0),
  activo: z.boolean().optional(),
});

const registrarIngresoSchema = z.object({
  insumoId: z.string().min(1),
  codigoLote: z.string().trim().min(1, "Ingresa el código de lote.").max(60),
  cantidad: z.number().int().positive("La cantidad debe ser mayor a cero."),
  fechaVencimiento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de vencimiento inválida.")
    .optional()
    .or(z.literal("")),
  proveedorId: z.string().min(1).optional(),
  proveedorNombre: z.string().trim().max(120).optional(),
  proveedorRuc: z.string().trim().max(20).optional(),
  comprobante: z.string().trim().max(80).optional(),
  precioTotal: z.number().min(0).optional(),
  precioPendiente: z.boolean().optional(),
  registroRecepcionId: z.string().min(1).optional(),
});

const completarPrecioLoteSchema = z.object({
  loteId: z.string().min(1),
  precioTotal: z.number().min(0, "Ingresa un monto válido."),
  comprobante: z.string().trim().max(80).optional(),
});

const registrarSalidaSchema = z.object({
  insumoId: z.string().min(1),
  cantidad: z.number().int().positive("La cantidad debe ser mayor a cero."),
  motivo: z.string().trim().min(3, "Indica el motivo de la salida.").max(300),
  referencia: z.string().trim().max(120).optional(),
});

const solicitarAjusteSchema = z.object({
  insumoId: z.string().min(1),
  stockFisicoContado: z.number().int().min(0, "Stock físico inválido."),
  motivo: z.string().trim().min(5, "Explica el motivo del ajuste.").max(300),
});

const resolverAjusteSchema = z.object({
  ajusteId: z.string().min(1),
  decision: z.enum(["APROBADO", "RECHAZADO"]),
  comentario: z.string().trim().max(300).optional(),
});

function primerErrorZod(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Datos inválidos.";
}

export async function crearInsumoAction(
  input: CrearInsumoInput,
): Promise<ActionResult<InsumoResumenDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = crearInsumoSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await crearInsumo(ctx, parsed.data, {
      repo: crearAlmacenRepoPrisma(ctx.empresaId),
    });
    revalidatePath("/almacen");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function actualizarInsumoAction(
  input: ActualizarInsumoInput,
): Promise<ActionResult<InsumoResumenDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = actualizarInsumoSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await actualizarInsumo(ctx, parsed.data, {
      repo: crearAlmacenRepoPrisma(ctx.empresaId),
    });
    revalidatePath("/almacen");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function registrarIngresoAction(
  input: RegistrarIngresoInput,
): Promise<ActionResult<LoteDTO>> {
  const ctx = await requireSesion();
  const parsed = registrarIngresoSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await registrarIngreso(
      ctx,
      {
        ...parsed.data,
        fechaVencimiento: parsed.data.fechaVencimiento || undefined,
      },
      { repo: crearAlmacenRepoPrisma(ctx.empresaId) },
    );
    revalidatePath("/almacen");
    revalidatePath("/recetas");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function completarPrecioLoteAction(
  input: CompletarPrecioLoteInput,
): Promise<ActionResult<LoteDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = completarPrecioLoteSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await completarPrecioLote(ctx, parsed.data, {
      repo: crearAlmacenRepoPrisma(ctx.empresaId),
    });
    revalidatePath("/almacen");
    revalidatePath("/recetas");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function registrarSalidaAction(
  input: RegistrarSalidaInput,
): Promise<ActionResult<ResultadoSalidaFefoDTO>> {
  const ctx = await requireSesion();
  const parsed = registrarSalidaSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await registrarSalidaFefo(ctx, parsed.data, {
      repo: crearAlmacenRepoPrisma(ctx.empresaId),
      tipoMovimiento: "SALIDA",
    });
    revalidatePath("/almacen");
    revalidatePath("/recetas");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function solicitarAjusteInventarioAction(
  input: SolicitarAjusteInventarioInput,
): Promise<ActionResult<AjusteInventarioDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = solicitarAjusteSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await solicitarAjusteInventario(ctx, parsed.data, {
      repo: crearAlmacenRepoPrisma(ctx.empresaId),
      reloj: relojSistema,
    });
    revalidatePath("/almacen");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function resolverAjusteInventarioAction(
  input: ResolverAjusteInventarioInput,
): Promise<ActionResult<AjusteInventarioDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO"] });
  const parsed = resolverAjusteSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await resolverAjusteInventario(ctx, parsed.data, {
      repo: crearAlmacenRepoPrisma(ctx.empresaId),
      reloj: relojSistema,
    });
    revalidatePath("/almacen");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}
