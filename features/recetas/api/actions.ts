"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  consumirInsumosParaProduccion,
  obtenerInsumosConCostos,
} from "@/features/almacen";
import { requireSesion } from "@/shared/auth";
import {
  actionError,
  actionOk,
  errorAActionResult,
  relojSistema,
  type ActionResult,
} from "@/shared/kernel";
import {
  calcularProduccionReceta,
  confirmarProduccion,
  guardarReceta,
} from "../application/casos-de-uso";
import type { PuertoAlmacenParaRecetas } from "../application/puertos";
import { crearRecetasRepoPrisma } from "../infrastructure/recetas-repo-prisma";
import type {
  CalculoProduccionDTO,
  ConfirmarProduccionInput,
  GuardarRecetaInput,
  OrdenProduccionDTO,
  RecetaDetalleDTO,
} from "./tipos";

const puertoAlmacen: PuertoAlmacenParaRecetas = {
  obtenerInsumosConCostos,
  consumirInsumosParaProduccion,
};

const guardarRecetaSchema = z.object({
  recetaId: z.string().min(1).optional(),
  nombre: z.string().trim().min(2, "Ingresa el nombre de la receta.").max(120),
  codigo: z.string().trim().max(40).optional(),
  descripcion: z.string().trim().max(300).optional(),
  rendimientoUnidades: z.number().int().positive("Rendimiento inválido."),
  unidadRendimiento: z.string().trim().min(1).max(40),
  mermaPct: z.number().min(0).max(80).optional(),
  precioVenta: z.number().min(0).nullable().optional(),
  activa: z.boolean().optional(),
  ingredientes: z
    .array(
      z.object({
        insumoId: z.string().min(1),
        cantidad: z.number().int().positive("Cantidad inválida."),
      }),
    )
    .min(1, "Agrega al menos un insumo a la receta."),
});

const calcularProduccionSchema = z.object({
  recetaId: z.string().min(1),
  cantidadAProducir: z
    .number()
    .int()
    .positive("Ingresa una cantidad válida a producir."),
});

const confirmarProduccionSchema = z.object({
  recetaId: z.string().min(1),
  cantidadAProducir: z
    .number()
    .int()
    .positive("Ingresa una cantidad válida a producir."),
  notas: z.string().trim().max(300).optional(),
});

function primerErrorZod(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Datos inválidos.";
}

export async function guardarRecetaAction(
  input: GuardarRecetaInput,
): Promise<ActionResult<RecetaDetalleDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = guardarRecetaSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await guardarReceta(ctx, parsed.data, {
      repo: crearRecetasRepoPrisma(ctx.empresaId),
      almacen: puertoAlmacen,
    });
    revalidatePath("/recetas");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function calcularProduccionAction(input: {
  readonly recetaId: string;
  readonly cantidadAProducir: number;
}): Promise<ActionResult<CalculoProduccionDTO>> {
  const ctx = await requireSesion();
  const parsed = calcularProduccionSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await calcularProduccionReceta(ctx, parsed.data, {
      repo: crearRecetasRepoPrisma(ctx.empresaId),
      almacen: puertoAlmacen,
    });
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function confirmarProduccionAction(
  input: ConfirmarProduccionInput,
): Promise<ActionResult<OrdenProduccionDTO>> {
  const ctx = await requireSesion();
  const parsed = confirmarProduccionSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await confirmarProduccion(ctx, parsed.data, {
      repo: crearRecetasRepoPrisma(ctx.empresaId),
      almacen: puertoAlmacen,
      reloj: relojSistema,
    });
    revalidatePath("/almacen");
    revalidatePath("/recetas");
    revalidatePath("/produccion");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}
