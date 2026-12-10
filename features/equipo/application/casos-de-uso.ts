import {
  asegurarRol,
  ErrorDominio,
  type Ctx,
  type Reloj,
} from "@/shared/kernel";
import type {
  ActualizarAreaInput,
  ActualizarEquipoInput,
  ActualizarPersonaInput,
  AreaDTO,
  CambiarPinInput,
  CompletarPrimerIngresoInput,
  CrearAreaInput,
  CrearEquipoInput,
  CrearPersonaInput,
  EquipoDTO,
  PersonaDTO,
  RestablecerAccesoInput,
} from "../api/tipos";
import {
  generarCorreoInterno,
  normalizarDni,
  puedeGestionarRol,
  validarContrasena,
} from "../domain/persona";
import {
  calcularFalloPin,
  estaPinBloqueado,
  validarFormatoPin,
  validarPinSeguro,
} from "../domain/pin";
import { validarRangoTemperatura } from "../domain/rango-temperatura";
import type {
  EquipoRepositorio,
  PasswordHasher,
  PinHasher,
} from "./puertos";

export async function crearPersona(
  ctx: Ctx,
  input: CrearPersonaInput,
  deps: {
    readonly repo: EquipoRepositorio;
    readonly passwordHasher: PasswordHasher;
  },
): Promise<PersonaDTO> {
  asegurarRol(ctx, ["DUENO", "SUPERVISOR"]);
  if (!puedeGestionarRol(ctx.rol, input.rol)) {
    throw ErrorDominio.noAutorizado(
      "Solo el dueño puede crear cuentas de dueño o supervisor.",
    );
  }

  const nombre = input.nombre.trim();
  if (nombre.length < 2) {
    throw ErrorDominio.validacion("Ingresa el nombre completo de la persona.");
  }

  const dni = normalizarDni(input.dni);
  validarContrasena(input.contrasenaTemporal);

  const email =
    input.email && input.email.trim() !== ""
      ? input.email.trim().toLowerCase()
      : generarCorreoInterno(dni, ctx.empresaId);

  const passwordHash = await deps.passwordHasher.hash(input.contrasenaTemporal);

  return deps.repo.crearPersonaConCuenta({
    actorUsuarioId: ctx.usuarioId,
    nombre,
    dni,
    email,
    rol: input.rol,
    passwordHash,
  });
}

export async function actualizarPersona(
  ctx: Ctx,
  input: ActualizarPersonaInput,
  deps: { readonly repo: EquipoRepositorio },
): Promise<PersonaDTO> {
  asegurarRol(ctx, ["DUENO"]);

  const existente = await deps.repo.obtenerPersona(input.personaId);
  if (!existente) {
    throw ErrorDominio.noEncontrado("No se encontró la persona seleccionada.");
  }

  const dejaDeSerDuenoActivo =
    existente.rol === "DUENO" &&
    existente.activo &&
    (input.rol !== "DUENO" || input.activo === false);

  if (dejaDeSerDuenoActivo) {
    const duenosActivos = await deps.repo.contarDuenosActivos();
    if (duenosActivos <= 1) {
      throw ErrorDominio.reglaNegocio(
        "Debe quedar al menos un dueño activo en la empresa.",
      );
    }
  }

  const nombre = input.nombre.trim();
  if (nombre.length < 2) {
    throw ErrorDominio.validacion("Ingresa el nombre completo de la persona.");
  }

  const dni =
    input.dni !== undefined && input.dni.trim() !== ""
      ? normalizarDni(input.dni)
      : undefined;

  const email =
    input.email !== undefined && input.email.trim() !== ""
      ? input.email.trim().toLowerCase()
      : undefined;

  return deps.repo.actualizarPersona({
    actorUsuarioId: ctx.usuarioId,
    personaId: input.personaId,
    nombre,
    dni,
    email,
    rol: input.rol,
    activo: input.activo,
  });
}

export async function cambiarEstadoPersona(
  ctx: Ctx,
  input: { readonly personaId: string; readonly activo: boolean },
  deps: { readonly repo: EquipoRepositorio },
): Promise<{ readonly personaId: string; readonly activo: boolean }> {
  asegurarRol(ctx, ["DUENO"]);

  if (!input.activo && input.personaId === ctx.usuarioId) {
    throw ErrorDominio.reglaNegocio("No puedes desactivar tu propia cuenta.");
  }

  const existente = await deps.repo.obtenerPersona(input.personaId);
  if (!existente) {
    throw ErrorDominio.noEncontrado("No se encontró la persona seleccionada.");
  }

  if (!input.activo && existente.rol === "DUENO" && existente.activo) {
    const duenosActivos = await deps.repo.contarDuenosActivos();
    if (duenosActivos <= 1) {
      throw ErrorDominio.reglaNegocio(
        "Debe quedar al menos un dueño activo en la empresa.",
      );
    }
  }

  return deps.repo.cambiarEstadoPersona({
    actorUsuarioId: ctx.usuarioId,
    personaId: input.personaId,
    activo: input.activo,
  });
}

export async function restablecerAcceso(
  ctx: Ctx,
  input: RestablecerAccesoInput,
  deps: {
    readonly repo: EquipoRepositorio;
    readonly passwordHasher: PasswordHasher;
  },
): Promise<{ readonly personaId: string; readonly sesionesRevocadas: number }> {
  asegurarRol(ctx, ["DUENO", "SUPERVISOR"]);

  const existente = await deps.repo.obtenerPersona(input.personaId);
  if (!existente) {
    throw ErrorDominio.noEncontrado("No se encontró la persona seleccionada.");
  }

  if (!puedeGestionarRol(ctx.rol, existente.rol)) {
    throw ErrorDominio.noAutorizado(
      "Solo el dueño puede restablecer el acceso de otro dueño o supervisor.",
    );
  }

  const reiniciarPin = Boolean(input.reiniciarPin);
  const desbloquearPin = Boolean(input.desbloquearPin) || reiniciarPin;

  let passwordHash: string | undefined;
  if (input.nuevaContrasenaTemporal) {
    validarContrasena(input.nuevaContrasenaTemporal);
    passwordHash = await deps.passwordHasher.hash(
      input.nuevaContrasenaTemporal,
    );
  }

  if (!passwordHash && !reiniciarPin && !desbloquearPin) {
    throw ErrorDominio.validacion(
      "Selecciona al menos una acción: nueva contraseña temporal, reiniciar PIN o desbloquear PIN.",
    );
  }

  return deps.repo.restablecerAccesoPersona({
    actorUsuarioId: ctx.usuarioId,
    personaId: input.personaId,
    passwordHash,
    reiniciarPin,
    desbloquearPin,
    marcarPrimerIngreso: Boolean(passwordHash) || reiniciarPin,
  });
}

export async function completarPrimerIngreso(
  ctx: Ctx,
  input: CompletarPrimerIngresoInput,
  deps: {
    readonly repo: EquipoRepositorio;
    readonly passwordHasher: PasswordHasher;
    readonly pinHasher: PinHasher;
    readonly reloj: Reloj;
  },
): Promise<{ readonly completadoEn: string }> {
  const estado = await deps.repo.obtenerEstadoPrimerIngreso(ctx.usuarioId);
  if (!estado || !estado.activo) {
    throw ErrorDominio.noAutorizado("Tu cuenta no está activa.");
  }

  if (!estado.tieneConsentimiento && input.aceptaDatosPersonales !== true) {
    throw ErrorDominio.validacion(
      "Debes aceptar el tratamiento de datos personales (Ley 29733) para continuar.",
    );
  }

  const nuevaContrasena = input.nuevaContrasena;
  let passwordHash: string | undefined;
  if (nuevaContrasena !== undefined && nuevaContrasena !== "") {
    validarContrasena(nuevaContrasena);
    passwordHash = await deps.passwordHasher.hash(nuevaContrasena);
  } else if (estado.cambioContrasenaPendiente) {
    throw ErrorDominio.validacion(
      "Debes crear una contraseña nueva para continuar.",
    );
  }

  const pinIngresado = input.pin?.trim();
  let pinHash: string | undefined;
  if (pinIngresado && pinIngresado !== "") {
    const pinLimpio = validarPinSeguro(pinIngresado);
    pinHash = await deps.pinHasher.hash(pinLimpio);
  } else if (!estado.tienePin) {
    throw ErrorDominio.validacion(
      "Debes crear tu PIN de firma de 4 dígitos para continuar.",
    );
  }

  const ahora = deps.reloj.ahora();
  const consentimientoEn =
    input.aceptaDatosPersonales === true || !estado.tieneConsentimiento
      ? ahora
      : undefined;

  await deps.repo.completarPrimerIngreso({
    usuarioId: ctx.usuarioId,
    passwordHash,
    pinHash,
    consentimientoEn,
  });

  return { completadoEn: ahora.toISOString() };
}

export async function verificarPinUsuario(
  ctx: Ctx,
  pin: string,
  deps: {
    readonly repo: EquipoRepositorio;
    readonly pinHasher: PinHasher;
    readonly reloj: Reloj;
  },
): Promise<void> {
  const pinLimpio = validarFormatoPin(pin);
  const estado = await deps.repo.obtenerEstadoPin(ctx.usuarioId);

  if (!estado || !estado.activo) {
    throw ErrorDominio.noAutorizado("Tu cuenta no está habilitada para firmar.");
  }

  if (!estado.pinFirmaHash) {
    throw ErrorDominio.reglaNegocio(
      "Aún no tienes un PIN de firma configurado.",
    );
  }

  const ahora = deps.reloj.ahora();
  if (estaPinBloqueado({
    intentosFallidos: estado.pinIntentosFallidos,
    bloqueadoHasta: estado.pinBloqueadoHasta,
  }, ahora)) {
    throw new ErrorDominio(
      "PIN_BLOQUEADO",
      "Tu PIN está bloqueado temporalmente por demasiados intentos fallidos.",
      { bloqueadoHasta: estado.pinBloqueadoHasta?.toISOString() },
    );
  }

  const coincide = await deps.pinHasher.verificar(
    pinLimpio,
    estado.pinFirmaHash,
  );

  if (!coincide) {
    const intentosBase =
      estado.pinBloqueadoHasta && estado.pinBloqueadoHasta <= ahora
        ? 0
        : estado.pinIntentosFallidos;
    const fallo = calcularFalloPin(intentosBase, ahora);
    await deps.repo.registrarFalloPin(
      ctx.usuarioId,
      fallo.nuevosIntentos,
      fallo.bloqueadoHasta,
    );

    if (fallo.quedoBloqueado) {
      throw new ErrorDominio(
        "PIN_BLOQUEADO",
        "PIN bloqueado por 15 minutos tras superar el límite de intentos. Pide al dueño restablecer tu acceso.",
        { bloqueadoHasta: fallo.bloqueadoHasta?.toISOString() },
      );
    }

    throw new ErrorDominio(
      "PIN_INCORRECTO",
      `PIN incorrecto. Te quedan ${fallo.intentosRestantes} intentos.`,
      { intentosRestantes: fallo.intentosRestantes },
    );
  }

  if (estado.pinIntentosFallidos > 0 || estado.pinBloqueadoHasta !== null) {
    await deps.repo.limpiarFallosPin(ctx.usuarioId);
  }
}

export async function cambiarPin(
  ctx: Ctx,
  input: CambiarPinInput,
  deps: {
    readonly repo: EquipoRepositorio;
    readonly pinHasher: PinHasher;
    readonly reloj: Reloj;
  },
): Promise<{ readonly actualizadoEn: string }> {
  const nuevoPin = validarPinSeguro(input.nuevoPin);
  const estado = await deps.repo.obtenerEstadoPin(ctx.usuarioId);

  if (!estado || !estado.activo) {
    throw ErrorDominio.noAutorizado("Tu cuenta no está activa.");
  }

  if (estado.pinFirmaHash) {
    if (!input.pinActual) {
      throw ErrorDominio.validacion("Ingresa tu PIN actual para cambiarlo.");
    }
    await verificarPinUsuario(ctx, input.pinActual, deps);
  }

  const nuevoHash = await deps.pinHasher.hash(nuevoPin);
  await deps.repo.actualizarPinHash(ctx.usuarioId, nuevoHash);
  return { actualizadoEn: deps.reloj.ahora().toISOString() };
}

export async function crearArea(
  ctx: Ctx,
  input: CrearAreaInput,
  deps: { readonly repo: EquipoRepositorio },
): Promise<AreaDTO> {
  asegurarRol(ctx, ["DUENO", "SUPERVISOR"]);

  const nombre = input.nombre.trim();
  if (nombre.length < 2) {
    throw ErrorDominio.validacion("Ingresa un nombre válido para el área.");
  }

  const descripcion =
    input.descripcion && input.descripcion.trim() !== ""
      ? input.descripcion.trim()
      : null;

  return deps.repo.crearArea({
    actorUsuarioId: ctx.usuarioId,
    nombre,
    descripcion,
  });
}

export async function actualizarArea(
  ctx: Ctx,
  input: ActualizarAreaInput,
  deps: { readonly repo: EquipoRepositorio },
): Promise<AreaDTO> {
  asegurarRol(ctx, ["DUENO", "SUPERVISOR"]);

  const existente = await deps.repo.obtenerArea(input.areaId);
  if (!existente) {
    throw ErrorDominio.noEncontrado("No se encontró el área seleccionada.");
  }

  const nombre = input.nombre.trim();
  if (nombre.length < 2) {
    throw ErrorDominio.validacion("Ingresa un nombre válido para el área.");
  }

  const descripcion =
    input.descripcion && input.descripcion.trim() !== ""
      ? input.descripcion.trim()
      : null;

  return deps.repo.actualizarArea({
    actorUsuarioId: ctx.usuarioId,
    areaId: input.areaId,
    nombre,
    descripcion,
    activo: input.activo,
  });
}

export async function crearEquipo(
  ctx: Ctx,
  input: CrearEquipoInput,
  deps: { readonly repo: EquipoRepositorio },
): Promise<EquipoDTO> {
  asegurarRol(ctx, ["DUENO", "SUPERVISOR"]);

  const nombre = input.nombre.trim();
  if (nombre.length < 2) {
    throw ErrorDominio.validacion("Ingresa un nombre válido para el equipo.");
  }

  validarRangoTemperatura(input.tMin, input.tMax);

  const area = await deps.repo.obtenerArea(input.areaId);
  if (!area) {
    throw ErrorDominio.noEncontrado("El área seleccionada no existe.");
  }

  const codigo =
    input.codigo && input.codigo.trim() !== "" ? input.codigo.trim() : null;

  return deps.repo.crearEquipo({
    actorUsuarioId: ctx.usuarioId,
    nombre,
    codigo,
    tipo: input.tipo,
    areaId: input.areaId,
    tMin: input.tMin,
    tMax: input.tMax,
  });
}

export async function actualizarEquipo(
  ctx: Ctx,
  input: ActualizarEquipoInput,
  deps: { readonly repo: EquipoRepositorio },
): Promise<EquipoDTO> {
  asegurarRol(ctx, ["DUENO", "SUPERVISOR"]);

  const existente = await deps.repo.obtenerEquipo(input.equipoId);
  if (!existente) {
    throw ErrorDominio.noEncontrado("No se encontró el equipo seleccionado.");
  }

  const nombre = input.nombre.trim();
  if (nombre.length < 2) {
    throw ErrorDominio.validacion("Ingresa un nombre válido para el equipo.");
  }

  validarRangoTemperatura(input.tMin, input.tMax);

  const area = await deps.repo.obtenerArea(input.areaId);
  if (!area) {
    throw ErrorDominio.noEncontrado("El área seleccionada no existe.");
  }

  const codigo =
    input.codigo && input.codigo.trim() !== "" ? input.codigo.trim() : null;

  return deps.repo.actualizarEquipo({
    actorUsuarioId: ctx.usuarioId,
    equipoId: input.equipoId,
    nombre,
    codigo,
    tipo: input.tipo,
    areaId: input.areaId,
    tMin: input.tMin,
    tMax: input.tMax,
    activo: input.activo,
  });
}
