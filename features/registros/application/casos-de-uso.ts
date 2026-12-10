import { createHash, randomBytes } from "node:crypto";
import {
  asegurarRol,
  ErrorDominio,
  type Ctx,
  type Reloj,
} from "@/shared/kernel";
import {
  construirClaveEvidencia,
  perteneceAEmpresaEnStorage,
  validarArchivoEvidencia,
} from "@/shared/storage/claves";
import type {
  ConfirmarEvidenciaInput,
  CorregirRegistroInput,
  DarVistoBuenoInput,
  EvidenciaDTO,
  FirmarRegistroInput,
  RegistroFirmadoResultadoDTO,
  ResumenHoyOperarioDTO,
  SolicitarUrlSubidaInput,
  UrlSubidaEvidenciaDTO,
} from "../api/tipos";
import {
  calcularHashRegistro,
  generarCodigoVerificacion,
  serializarCanonico,
} from "../domain/canonico";
import { validarRequisitosFirma } from "../domain/evaluacion";
import { construirTareasDelDia, fechaLimaISO } from "../domain/tareas";
import type {
  RegistrosRepositorio,
  StorageEvidencias,
  VerificadorPin,
} from "./puertos";

export async function sincronizarTareasDeHoy(
  _ctx: Ctx,
  deps: { readonly repo: RegistrosRepositorio; readonly reloj: Reloj },
): Promise<ResumenHoyOperarioDTO> {
  const ahora = deps.reloj.ahora();
  const fecha = fechaLimaISO(ahora);

  const [plantillas, equipos, areas] = await Promise.all([
    deps.repo.listarPlantillasProgramables(),
    deps.repo.listarEquiposProgramables(),
    deps.repo.listarAreasProgramables(),
  ]);

  const blueprints = construirTareasDelDia({
    fecha,
    plantillas,
    equipos,
    areas,
  });

  if (blueprints.length > 0) {
    await deps.repo.asegurarTareasDelDia(blueprints);
  }
  await deps.repo.marcarTareasVencidas(ahora);

  const tareas = await deps.repo.listarTareasPorFecha(fecha);
  const hechas = tareas.filter((t) => t.estado === "HECHA").length;
  const pendientes = tareas.filter((t) => t.estado === "PENDIENTE").length;
  const vencidas = tareas.filter((t) => t.estado === "VENCIDA").length;

  return {
    fecha,
    total: tareas.length,
    hechas,
    pendientes,
    vencidas,
    tareas,
  };
}

export async function solicitarUrlSubidaEvidencia(
  ctx: Ctx,
  input: SolicitarUrlSubidaInput,
  deps: { readonly storage: StorageEvidencias },
): Promise<UrlSubidaEvidenciaDTO> {
  const tipoValido = validarArchivoEvidencia(
    input.contentType,
    input.tamanoBytes,
  );
  const evidenciaId = `ev_${randomBytes(10).toString("hex")}`;
  const storagePath = construirClaveEvidencia(
    ctx.empresaId,
    evidenciaId,
    tipoValido,
  );

  const { url, expiraEn } = await deps.storage.crearUrlSubida({
    key: storagePath,
    contentType: tipoValido,
    contentLength: input.tamanoBytes,
  });

  return {
    evidenciaId,
    uploadUrl: url,
    storagePath,
    expiraEn: expiraEn.toISOString(),
  };
}

export async function confirmarEvidencia(
  ctx: Ctx,
  input: ConfirmarEvidenciaInput,
  deps: {
    readonly repo: RegistrosRepositorio;
    readonly storage: StorageEvidencias;
    readonly reloj: Reloj;
  },
): Promise<EvidenciaDTO> {
  validarArchivoEvidencia(input.contentType, input.tamanoBytes);

  if (
    !perteneceAEmpresaEnStorage(input.storagePath, ctx.empresaId, "evidencias")
  ) {
    throw ErrorDominio.noAutorizado(
      "La ruta de archivo no pertenece a tu empresa.",
    );
  }

  const sha = input.sha256.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(sha)) {
    throw ErrorDominio.validacion("El hash SHA-256 de la evidencia es inválido.");
  }

  // La hora oficial de captura la fija el servidor (ARQUITECTURA.md §4 y §5).
  const tomadaEn = deps.reloj.ahora();

  const guardada = await deps.repo.guardarEvidenciaConfirmada({
    id: input.evidenciaId,
    usuarioId: ctx.usuarioId,
    tipo: input.tipo,
    storagePath: input.storagePath,
    contentType: input.contentType,
    tamanoBytes: input.tamanoBytes,
    sha256: sha,
    tomadaEn,
  });

  const urlLectura = await deps.storage.crearUrlLectura(guardada.storagePath);
  return { ...guardada, urlLectura };
}

export async function firmarRegistro(
  ctx: Ctx,
  input: FirmarRegistroInput,
  deps: {
    readonly repo: RegistrosRepositorio;
    readonly verificarPin: VerificadorPin;
    readonly reloj: Reloj;
    readonly generarSufijo?: () => string;
  },
): Promise<RegistroFirmadoResultadoDTO> {
  // 1. Verificar PIN del firmante (maneja intentos fallidos y bloqueo)
  await deps.verificarPin(ctx, input.pin);

  // 2. Cargar plantilla y validar versión
  const plantilla = await deps.repo.obtenerPlantilla(input.plantillaId);
  if (!plantilla || !plantilla.activa) {
    throw ErrorDominio.noEncontrado("No se encontró la plantilla seleccionada.");
  }
  if (plantilla.version !== input.plantillaVersion) {
    throw ErrorDominio.conflicto(
      "La versión del formulario cambió. Recarga la pantalla e inténtalo de nuevo.",
    );
  }

  // 3. Cargar tarea y equipo si aplica
  const tarea = input.tareaId
    ? await deps.repo.obtenerTarea(input.tareaId)
    : null;
  if (input.tareaId && !tarea) {
    throw ErrorDominio.noEncontrado("No se encontró la tarea programada.");
  }
  if (tarea && tarea.estado === "HECHA") {
    throw ErrorDominio.conflicto("Esta tarea ya fue registrada y firmada.");
  }

  const equipoId = input.equipoId ?? tarea?.equipoId ?? null;
  const equipoInfo = equipoId
    ? await deps.repo.obtenerEquipoRango(equipoId)
    : null;
  if (equipoId && !equipoInfo) {
    throw ErrorDominio.noEncontrado("El equipo seleccionado no existe.");
  }

  const areaId = input.areaId ?? equipoInfo?.areaId ?? tarea?.areaId ?? null;

  // 4. Validar evidencias asociadas (deben pertenecer a la empresa)
  const todosIds = Array.from(
    new Set([
      ...input.evidenciasIds,
      ...(input.accionCorrectiva?.evidenciasIds ?? []),
    ]),
  );
  const evidencias =
    todosIds.length > 0 ? await deps.repo.obtenerEvidenciasPorIds(todosIds) : [];
  if (evidencias.length !== todosIds.length) {
    throw ErrorDominio.validacion(
      "Una o más fotos de evidencia no fueron confirmadas o no pertenecen a tu empresa.",
    );
  }
  const mapaSha = new Map(evidencias.map((e) => [e.id, e.sha256]));

  // 5. Evaluar valores, foto obligatoria y acción correctiva
  const esRondaAgrupada =
    (plantilla.categoria === "TEMPERATURAS" && !equipoId) ||
    plantilla.campos.some((c) => c.tipo === "equipos_temperatura") ||
    (typeof input.valores.porEquipo === "object" &&
      input.valores.porEquipo !== null);
  let equiposRango:
    | readonly {
        readonly id: string;
        readonly nombre: string;
        readonly tMin: number;
        readonly tMax: number;
      }[]
    | null = null;
  if (esRondaAgrupada) {
    const todosEquipos = await deps.repo.listarEquiposProgramables();
    equiposRango = todosEquipos
      .filter((e) => e.tipo !== "HORNO")
      .filter((e) => (equipoId ? e.id === equipoId : areaId ? e.areaId === areaId : true))
      .map((e) => ({
        id: e.id,
        nombre: e.nombre,
        tMin: e.tMin,
        tMax: e.tMax,
      }));
  }

  const evaluacion = validarRequisitosFirma({
    campos: plantilla.campos,
    fotoObligatoria: plantilla.fotoObligatoria,
    valores: input.valores,
    rangoEquipo: equipoInfo?.rango ?? null,
    equiposRango,
    evidenciasIds: input.evidenciasIds,
    accionCorrectiva: input.accionCorrectiva,
  });

  // 6. Hora del servidor y hash SHA-256 canónico
  const firmadoEn = deps.reloj.ahora();
  const accionNormalizada = input.accionCorrectiva
    ? {
        descripcion: input.accionCorrectiva.descripcion.trim(),
        medidaInmediata:
          input.accionCorrectiva.medidaInmediata?.trim() || null,
        evidenciasIds: [...input.accionCorrectiva.evidenciasIds],
      }
    : null;

  const hash = calcularHashRegistro({
    empresaId: ctx.empresaId,
    plantillaCodigo: plantilla.codigo,
    plantillaVersion: plantilla.version,
    version: 1,
    reemplazaAId: null,
    motivoCorreccion: null,
    areaId,
    equipoId,
    valores: input.valores,
    fueraDeRango: evaluacion.fueraDeRango,
    evidenciasSha256: input.evidenciasIds.map((id) => mapaSha.get(id) ?? ""),
    accionCorrectiva: accionNormalizada
      ? {
          descripcion: accionNormalizada.descripcion,
          medidaInmediata: accionNormalizada.medidaInmediata,
          evidenciasSha256: accionNormalizada.evidenciasIds.map(
            (id) => mapaSha.get(id) ?? "",
          ),
        }
      : null,
    usuarioId: ctx.usuarioId,
    firmadoEn: firmadoEn.toISOString(),
  });

  const sufijo = deps.generarSufijo
    ? deps.generarSufijo()
    : randomBytes(3).toString("hex");
  const codigoVerificacion = generarCodigoVerificacion(firmadoEn, sufijo);
  const titulo = tarea?.titulo ?? equipoInfo?.nombre ?? plantilla.nombre;

  const { registroId } = await deps.repo.crearRegistroFirmado({
    codigoVerificacion,
    plantillaId: plantilla.id,
    plantillaVersion: plantilla.version,
    tareaId: tarea?.id ?? null,
    areaId,
    equipoId,
    titulo,
    valores: input.valores,
    fueraDeRango: evaluacion.fueraDeRango,
    evidenciasIds: input.evidenciasIds,
    accionCorrectiva: accionNormalizada,
    usuarioId: ctx.usuarioId,
    firmadoEn,
    hash,
    dispositivo: input.dispositivo?.trim() || null,
  });

  return {
    registroId,
    codigoVerificacion,
    version: 1,
    hash,
    firmadoEn: firmadoEn.toISOString(),
    fueraDeRango: evaluacion.fueraDeRango,
  };
}

export async function corregirRegistro(
  ctx: Ctx,
  input: CorregirRegistroInput,
  deps: {
    readonly repo: RegistrosRepositorio;
    readonly verificarPin: VerificadorPin;
    readonly reloj: Reloj;
    readonly generarSufijo?: () => string;
  },
): Promise<RegistroFirmadoResultadoDTO> {
  const motivo = input.motivo.trim();
  if (motivo.length < 10) {
    throw ErrorDominio.validacion(
      "Indica un motivo de corrección claro (al menos 10 caracteres).",
    );
  }

  await deps.verificarPin(ctx, input.pin);

  const original = await deps.repo.obtenerRegistroParaCorreccion(
    input.registroOriginalId,
  );
  if (!original) {
    throw ErrorDominio.noEncontrado("No se encontró el registro a corregir.");
  }
  if (original.estado === "REEMPLAZADO") {
    throw ErrorDominio.inmutable(
      "Esta versión ya fue reemplazada por una corrección posterior. Corrige la versión vigente.",
    );
  }

  const plantilla = await deps.repo.obtenerPlantilla(original.plantillaId);
  if (!plantilla) {
    throw ErrorDominio.noEncontrado(
      "No se encontró la plantilla asociada al registro.",
    );
  }

  const equipoInfo = original.equipoId
    ? await deps.repo.obtenerEquipoRango(original.equipoId)
    : null;

  const todosIds = Array.from(
    new Set([
      ...input.evidenciasIds,
      ...(input.accionCorrectiva?.evidenciasIds ?? []),
    ]),
  );
  const evidencias =
    todosIds.length > 0 ? await deps.repo.obtenerEvidenciasPorIds(todosIds) : [];
  if (evidencias.length !== todosIds.length) {
    throw ErrorDominio.validacion(
      "Una o más fotos de evidencia no fueron confirmadas o no pertenecen a tu empresa.",
    );
  }
  const mapaSha = new Map(evidencias.map((e) => [e.id, e.sha256]));

  const esRondaAgrupada =
    (plantilla.categoria === "TEMPERATURAS" && !original.equipoId) ||
    plantilla.campos.some((c) => c.tipo === "equipos_temperatura") ||
    (typeof input.valores.porEquipo === "object" &&
      input.valores.porEquipo !== null);
  let equiposRango:
    | readonly {
        readonly id: string;
        readonly nombre: string;
        readonly tMin: number;
        readonly tMax: number;
      }[]
    | null = null;
  if (esRondaAgrupada) {
    const todosEquipos = await deps.repo.listarEquiposProgramables();
    equiposRango = todosEquipos
      .filter((e) => e.tipo !== "HORNO")
      .filter((e) =>
        original.equipoId
          ? e.id === original.equipoId
          : original.areaId
            ? e.areaId === original.areaId
            : true,
      )
      .map((e) => ({
        id: e.id,
        nombre: e.nombre,
        tMin: e.tMin,
        tMax: e.tMax,
      }));
  }

  const evaluacion = validarRequisitosFirma({
    campos: plantilla.campos,
    fotoObligatoria: plantilla.fotoObligatoria,
    valores: input.valores,
    rangoEquipo: equipoInfo?.rango ?? null,
    equiposRango,
    evidenciasIds: input.evidenciasIds,
    accionCorrectiva: input.accionCorrectiva,
  });

  const firmadoEn = deps.reloj.ahora();
  const nuevaVersion = original.version + 1;
  const accionNormalizada = input.accionCorrectiva
    ? {
        descripcion: input.accionCorrectiva.descripcion.trim(),
        medidaInmediata:
          input.accionCorrectiva.medidaInmediata?.trim() || null,
        evidenciasIds: [...input.accionCorrectiva.evidenciasIds],
      }
    : null;

  const hash = calcularHashRegistro({
    empresaId: ctx.empresaId,
    plantillaCodigo: original.plantillaCodigo,
    plantillaVersion: original.plantillaVersion,
    version: nuevaVersion,
    reemplazaAId: original.id,
    motivoCorreccion: motivo,
    areaId: original.areaId,
    equipoId: original.equipoId,
    valores: input.valores,
    fueraDeRango: evaluacion.fueraDeRango,
    evidenciasSha256: input.evidenciasIds.map((id) => mapaSha.get(id) ?? ""),
    accionCorrectiva: accionNormalizada
      ? {
          descripcion: accionNormalizada.descripcion,
          medidaInmediata: accionNormalizada.medidaInmediata,
          evidenciasSha256: accionNormalizada.evidenciasIds.map(
            (id) => mapaSha.get(id) ?? "",
          ),
        }
      : null,
    usuarioId: ctx.usuarioId,
    firmadoEn: firmadoEn.toISOString(),
  });

  const sufijo = deps.generarSufijo
    ? deps.generarSufijo()
    : randomBytes(3).toString("hex");
  const codigoVerificacion = generarCodigoVerificacion(firmadoEn, sufijo);

  const { registroId } = await deps.repo.crearCorreccionFirmada({
    registroOriginalId: original.id,
    nuevaVersion,
    motivo,
    codigoVerificacion,
    plantillaId: original.plantillaId,
    plantillaVersion: original.plantillaVersion,
    tareaId: original.tareaId,
    areaId: original.areaId,
    equipoId: original.equipoId,
    titulo: original.titulo,
    valores: input.valores,
    fueraDeRango: evaluacion.fueraDeRango,
    evidenciasIds: input.evidenciasIds,
    accionCorrectiva: accionNormalizada,
    usuarioId: ctx.usuarioId,
    firmadoEn,
    hash,
    dispositivo: input.dispositivo?.trim() || null,
  });

  return {
    registroId,
    codigoVerificacion,
    version: nuevaVersion,
    hash,
    firmadoEn: firmadoEn.toISOString(),
    fueraDeRango: evaluacion.fueraDeRango,
  };
}

export async function darVistoBueno(
  ctx: Ctx,
  input: DarVistoBuenoInput,
  deps: {
    readonly repo: RegistrosRepositorio;
    readonly verificarPin: VerificadorPin;
    readonly reloj: Reloj;
  },
): Promise<{
  readonly registroId: string;
  readonly estado: "APROBADO" | "OBSERVADO";
  readonly firmadoEn: string;
}> {
  asegurarRol(ctx, ["DUENO", "SUPERVISOR"]);
  await deps.verificarPin(ctx, input.pin);

  const registro = await deps.repo.obtenerRegistroParaVistoBueno(
    input.registroId,
  );
  if (!registro) {
    throw ErrorDominio.noEncontrado("No se encontró el registro.");
  }
  if (registro.estado === "REEMPLAZADO") {
    throw ErrorDominio.inmutable(
      "No se puede dar visto bueno a una versión reemplazada.",
    );
  }
  if (!registro.accionCorrectivaId) {
    throw ErrorDominio.reglaNegocio(
      "Este registro no tiene una acción correctiva pendiente de visto bueno.",
    );
  }

  const comentario = input.comentario?.trim() || null;
  if (input.decision === "OBSERVADO" && (!comentario || comentario.length < 5)) {
    throw ErrorDominio.validacion(
      "Agrega un comentario explicando la observación.",
    );
  }

  const firmadoEn = deps.reloj.ahora();
  const hash = createHash("sha256")
    .update(
      serializarCanonico({
        tipo: "VISTO_BUENO",
        empresaId: ctx.empresaId,
        registroId: registro.id,
        hashRegistro: registro.hashActual,
        decision: input.decision,
        comentario,
        usuarioId: ctx.usuarioId,
        firmadoEn: firmadoEn.toISOString(),
      }),
      "utf8",
    )
    .digest("hex");

  await deps.repo.registrarVistoBueno({
    registroId: registro.id,
    accionCorrectivaId: registro.accionCorrectivaId,
    decision: input.decision,
    comentario,
    usuarioId: ctx.usuarioId,
    firmadoEn,
    hash,
    dispositivo: input.dispositivo?.trim() || null,
  });

  return {
    registroId: registro.id,
    estado: input.decision,
    firmadoEn: firmadoEn.toISOString(),
  };
}
