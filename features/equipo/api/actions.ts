"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSesion } from "@/shared/auth";
import {
  actionError,
  actionOk,
  errorAActionResult,
  relojSistema,
  ROLES,
  type ActionResult,
} from "@/shared/kernel";
import {
  actualizarArea,
  actualizarEquipo,
  actualizarPersona,
  cambiarEstadoPersona,
  cambiarPin,
  completarPrimerIngreso,
  crearArea,
  crearEquipo,
  crearPersona,
  restablecerAcceso,
} from "../application/casos-de-uso";
import { crearEquipoRepoPrisma } from "../infrastructure/equipo-repo-prisma";
import { passwordHasherBetterAuth } from "../infrastructure/password-hasher";
import { pinHasherScrypt } from "../infrastructure/pin-hasher";
import {
  TIPOS_EQUIPO,
  type ActualizarAreaInput,
  type ActualizarEquipoInput,
  type ActualizarPersonaInput,
  type AreaDTO,
  type CambiarPinInput,
  type CompletarPrimerIngresoInput,
  type CrearAreaInput,
  type CrearEquipoInput,
  type CrearPersonaInput,
  type EquipoDTO,
  type PersonaDTO,
  type RestablecerAccesoInput,
} from "./tipos";

const rolSchema = z.enum(ROLES);
const tipoEquipoSchema = z.enum(TIPOS_EQUIPO);

const crearPersonaSchema = z.object({
  nombre: z.string().trim().min(2, "Ingresa el nombre completo."),
  dni: z.string().trim().min(6, "DNI o documento inválido.").max(15),
  email: z.string().trim().email("Correo inválido.").optional().or(z.literal("")),
  rol: rolSchema,
  contrasenaTemporal: z
    .string()
    .min(8, "La contraseña temporal debe tener al menos 8 caracteres.")
    .max(128),
});

const actualizarPersonaSchema = z.object({
  personaId: z.string().min(1),
  nombre: z.string().trim().min(2, "Ingresa el nombre completo."),
  dni: z.string().trim().min(6).max(15).optional().or(z.literal("")),
  email: z.string().trim().email("Correo inválido.").optional().or(z.literal("")),
  rol: rolSchema,
  activo: z.boolean().optional(),
});

const cambiarEstadoPersonaSchema = z.object({
  personaId: z.string().min(1),
  activo: z.boolean(),
});

const restablecerAccesoSchema = z.object({
  personaId: z.string().min(1),
  nuevaContrasenaTemporal: z.string().min(8).max(128).optional().or(z.literal("")),
  reiniciarPin: z.boolean().optional(),
  desbloquearPin: z.boolean().optional(),
});

const completarPrimerIngresoSchema = z.object({
  nuevaContrasena: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(128)
    .optional()
    .or(z.literal("")),
  pin: z
    .string()
    .regex(/^\d{4}$/, "El PIN debe tener exactamente 4 dígitos.")
    .optional()
    .or(z.literal("")),
  aceptaDatosPersonales: z.literal(true).optional(),
});

const cambiarPinSchema = z.object({
  pinActual: z.string().regex(/^\d{4}$/, "El PIN actual debe tener 4 dígitos.").optional(),
  nuevoPin: z.string().regex(/^\d{4}$/, "El nuevo PIN debe tener 4 dígitos."),
});

const crearAreaSchema = z.object({
  nombre: z.string().trim().min(2, "Ingresa un nombre para el área.").max(100),
  descripcion: z.string().trim().max(300).optional(),
});

const actualizarAreaSchema = z.object({
  areaId: z.string().min(1),
  nombre: z.string().trim().min(2, "Ingresa un nombre para el área.").max(100),
  descripcion: z.string().trim().max(300).optional(),
  activo: z.boolean().optional(),
});

const crearEquipoSchema = z.object({
  nombre: z.string().trim().min(2, "Ingresa un nombre para el equipo.").max(100),
  codigo: z.string().trim().max(30).optional(),
  tipo: tipoEquipoSchema,
  areaId: z.string().min(1, "Selecciona un área."),
  tMin: z.number().finite(),
  tMax: z.number().finite(),
});

const actualizarEquipoSchema = z.object({
  equipoId: z.string().min(1),
  nombre: z.string().trim().min(2, "Ingresa un nombre para el equipo.").max(100),
  codigo: z.string().trim().max(30).optional(),
  tipo: tipoEquipoSchema,
  areaId: z.string().min(1, "Selecciona un área."),
  tMin: z.number().finite(),
  tMax: z.number().finite(),
  activo: z.boolean().optional(),
});

function primerErrorZod(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Datos inválidos.";
}

export async function crearPersonaAction(
  input: CrearPersonaInput,
): Promise<ActionResult<PersonaDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = crearPersonaSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await crearPersona(
      ctx,
      {
        ...parsed.data,
        email: parsed.data.email || undefined,
      },
      {
        repo: crearEquipoRepoPrisma(ctx.empresaId),
        passwordHasher: passwordHasherBetterAuth,
      },
    );
    revalidatePath("/equipo");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function actualizarPersonaAction(
  input: ActualizarPersonaInput,
): Promise<ActionResult<PersonaDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO"] });
  const parsed = actualizarPersonaSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await actualizarPersona(
      ctx,
      {
        ...parsed.data,
        dni: parsed.data.dni || undefined,
        email: parsed.data.email || undefined,
      },
      { repo: crearEquipoRepoPrisma(ctx.empresaId) },
    );
    revalidatePath("/equipo");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function cambiarEstadoPersonaAction(input: {
  readonly personaId: string;
  readonly activo: boolean;
}): Promise<ActionResult<{ readonly personaId: string; readonly activo: boolean }>> {
  const ctx = await requireSesion({ roles: ["DUENO"] });
  const parsed = cambiarEstadoPersonaSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await cambiarEstadoPersona(ctx, parsed.data, {
      repo: crearEquipoRepoPrisma(ctx.empresaId),
    });
    revalidatePath("/equipo");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function restablecerAccesoAction(
  input: RestablecerAccesoInput,
): Promise<ActionResult<{ readonly personaId: string; readonly sesionesRevocadas: number }>> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = restablecerAccesoSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await restablecerAcceso(
      ctx,
      {
        ...parsed.data,
        nuevaContrasenaTemporal:
          parsed.data.nuevaContrasenaTemporal || undefined,
      },
      {
        repo: crearEquipoRepoPrisma(ctx.empresaId),
        passwordHasher: passwordHasherBetterAuth,
      },
    );
    revalidatePath("/equipo");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function completarPrimerIngresoAction(
  input: CompletarPrimerIngresoInput,
): Promise<ActionResult<{ readonly completadoEn: string }>> {
  const ctx = await requireSesion({ permitirPrimerIngreso: true });
  const parsed = completarPrimerIngresoSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await completarPrimerIngreso(
      ctx,
      {
        nuevaContrasena: parsed.data.nuevaContrasena || undefined,
        pin: parsed.data.pin || undefined,
        aceptaDatosPersonales: parsed.data.aceptaDatosPersonales,
      },
      {
        repo: crearEquipoRepoPrisma(ctx.empresaId),
        passwordHasher: passwordHasherBetterAuth,
        pinHasher: pinHasherScrypt,
        reloj: relojSistema,
      },
    );
    revalidatePath("/");
    revalidatePath("/hoy");
    revalidatePath("/perfil");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function cambiarPinAction(
  input: CambiarPinInput,
): Promise<ActionResult<{ readonly actualizadoEn: string }>> {
  const ctx = await requireSesion();
  const parsed = cambiarPinSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await cambiarPin(ctx, parsed.data, {
      repo: crearEquipoRepoPrisma(ctx.empresaId),
      pinHasher: pinHasherScrypt,
      reloj: relojSistema,
    });
    revalidatePath("/perfil");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function crearAreaAction(
  input: CrearAreaInput,
): Promise<ActionResult<AreaDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = crearAreaSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await crearArea(ctx, parsed.data, {
      repo: crearEquipoRepoPrisma(ctx.empresaId),
    });
    revalidatePath("/areas");
    revalidatePath("/equipo");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function actualizarAreaAction(
  input: ActualizarAreaInput,
): Promise<ActionResult<AreaDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = actualizarAreaSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await actualizarArea(ctx, parsed.data, {
      repo: crearEquipoRepoPrisma(ctx.empresaId),
    });
    revalidatePath("/areas");
    revalidatePath("/equipo");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function crearEquipoAction(
  input: CrearEquipoInput,
): Promise<ActionResult<EquipoDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = crearEquipoSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await crearEquipo(ctx, parsed.data, {
      repo: crearEquipoRepoPrisma(ctx.empresaId),
    });
    revalidatePath("/areas");
    revalidatePath("/equipo");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}

export async function actualizarEquipoAction(
  input: ActualizarEquipoInput,
): Promise<ActionResult<EquipoDTO>> {
  const ctx = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const parsed = actualizarEquipoSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("VALIDACION", primerErrorZod(parsed.error));
  }

  try {
    const data = await actualizarEquipo(ctx, parsed.data, {
      repo: crearEquipoRepoPrisma(ctx.empresaId),
    });
    revalidatePath("/areas");
    revalidatePath("/equipo");
    return actionOk(data);
  } catch (error) {
    return errorAActionResult(error);
  }
}
