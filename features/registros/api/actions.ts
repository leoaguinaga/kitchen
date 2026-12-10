"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verificarPinDeSesion } from "@/features/equipo";
import { requireSesion } from "@/shared/auth";
import {
  actionError,
  actionOk,
  errorAActionResult,
  relojSistema,
  type ActionResult,
} from "@/shared/kernel";
import {
  confirmarEvidencia,
  corregirRegistro,
  darVistoBueno,
  firmarRegistro,
  solicitarUrlSubidaEvidencia,
} from "../application/casos-de-uso";
import { crearRegistrosRepoPrisma } from "../infrastructure/registros-repo-prisma";
import { generarYGuardarExpedientePdf } from "../infrastructure/expedientes-repo-prisma";
import { storageEvidenciasR2 } from "../infrastructure/storage-r2-adapter";
import type {
  ConfirmarEvidenciaInput,
  CorregirRegistroInput,
  DarVistoBuenoInput,
  EvidenciaDTO,
  ExpedienteDTO,
  FirmarRegistroInput,
  GenerarExpedienteInput,
  RegistroFirmadoResultadoDTO,
  SolicitarUrlSubidaInput,
  UrlSubidaEvidenciaDTO,
} from "./tipos";

const tipoEvidenciaSchema = z.enum(["REGISTRO", "ACCION_CORRECTIVA"]);
const contentTypeImagenSchema = z.enum([
  "image/jpeg",
  "image/webp",
  "image/png",
]);

const solicitarUrlSubidaSchema = z.object({
  contentType: contentTypeImagenSchema,
  tamanoBytes: z.number().int().positive(),
  tipo: tipoEvidenciaSchema,
});

const confirmarEvidenciaSchema = z.object({
  evidenciaId: z.string().min(1),
  storagePath: z.string().min(1),
  sha256: z.string().regex(/^[a-fA-F0-9]{64}$/, "SHA-256 inválido."),
  contentType: contentTypeImagenSchema,
  tamanoBytes: z.number().int().positive(),
  tipo: tipoEvidenciaSchema,
  tomadaEn: z.string().optional(),
});

const accionCorrectivaSchema = z.object({
  descripcion: z.string().trim().min(5, "Describe la acción correctiva."),
  medidaInmediata: z.string().trim().max(300).optional(),
  evidenciasIds: z.array(z.string().min(1)).default([]),
});

const firmarRegistroSchema = z.object({
  tareaId: z.string().min(1).optional(),
  plantillaId: z.string().min(1),
  plantillaVersion: z.number().int().positive(),
  areaId: z.string().min(1).optional(),
  equipoId: z.string().min(1).optional(),
  valores: z.record(z.string(), z.unknown()),
  evidenciasIds: z.array(z.string().min(1)).default([]),
  accionCorrectiva: accionCorrectivaSchema.optional(),
  pin: z.string().regex(/^\d{4}$/, "El PIN debe tener 4 dígitos."),
  dispositivo: z.string().trim().max(200).optional(),
});

const corregirRegistroSchema = z.object({
  registroOriginalId: z.string().min(1),
  motivo: z
    .string()
    .trim()
    .min(10, "Indica el motivo de la corrección (mínimo 10 caracteres).")
    .max(500),
  valores: z.record(z.string(), z.unknown()),
  evidenciasIds: z.array(z.string().min(1)).default([]),
  accionCorrectiva: accionCorrectivaSchema.optional(),
  pin: z.string().regex(/^\d{4}$/, "El PIN debe tener 4 dígitos."),
  dispositivo: z.string().trim().max(200).optional(),
});

const darVistoBuenoSchema = z.object({
  registroId: z.string().min(1),
  decision: z.enum(["APROBADO", "OBSERVADO"]),
  comentario: z.string().trim().max(500).optional(),
  pin: z.string().regex(/^\d{4}$/, "El PIN debe tener 4 dígitos."),
  dispositivo: z.string().trim().max(200).optional(),
});

function primerErrorZod(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Datos inválidos.";
}

export async function solicitarUrlSubidaEvidenciaAction(
  input: SolicitarUrlSubidaInput,
): Promise<ActionResult<UrlSubidaEvidenciaDTO>> {
  const ctx = await requireSesion();
  const parsed = solicitarUrlSubidaSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await solicitarUrlSubidaEvidencia(ctx, parsed.data, {
      storage: storageEvidenciasR2,
    });
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function confirmarEvidenciaAction(
  input: ConfirmarEvidenciaInput,
): Promise<ActionResult<EvidenciaDTO>> {
  const ctx = await requireSesion();
  const parsed = confirmarEvidenciaSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await confirmarEvidencia(ctx, parsed.data, {
      repo: crearRegistrosRepoPrisma(ctx.empresaId),
      storage: storageEvidenciasR2,
      reloj: relojSistema,
    });
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function firmarRegistroAction(
  input: FirmarRegistroInput,
): Promise<ActionResult<RegistroFirmadoResultadoDTO>> {
  const ctx = await requireSesion();
  const parsed = firmarRegistroSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await firmarRegistro(ctx, parsed.data, {
      repo: crearRegistrosRepoPrisma(ctx.empresaId),
      verificarPin: verificarPinDeSesion,
      reloj: relojSistema,
    });
    revalidatePath("/hoy");
    revalidatePath("/registros");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function corregirRegistroAction(
  input: CorregirRegistroInput,
): Promise<ActionResult<RegistroFirmadoResultadoDTO>> {
  const ctx = await requireSesion();
  const parsed = corregirRegistroSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await corregirRegistro(ctx, parsed.data, {
      repo: crearRegistrosRepoPrisma(ctx.empresaId),
      verificarPin: verificarPinDeSesion,
      reloj: relojSistema,
    });
    revalidatePath("/registros");
    revalidatePath(`/registros/${input.registroOriginalId}`);
    revalidatePath(`/registros/${data.registroId}`);
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function darVistoBuenoAction(
  input: DarVistoBuenoInput,
): Promise<
  ActionResult<{
    readonly registroId: string;
    readonly estado: "APROBADO" | "OBSERVADO";
    readonly firmadoEn: string;
  }>
> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = darVistoBuenoSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await darVistoBueno(ctx, parsed.data, {
      repo: crearRegistrosRepoPrisma(ctx.empresaId),
      verificarPin: verificarPinDeSesion,
      reloj: relojSistema,
    });
    revalidatePath("/hoy");
    revalidatePath("/registros");
    revalidatePath(`/registros/${input.registroId}`);
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

const generarExpedienteSchema = z.object({
  desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inicial inválida."),
  hasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha final inválida."),
  plantillasIds: z.array(z.string().min(1)).optional(),
});

export async function generarExpedienteAction(
  input: GenerarExpedienteInput,
): Promise<ActionResult<ExpedienteDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = generarExpedienteSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await generarYGuardarExpedientePdf(ctx, parsed.data);
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}
