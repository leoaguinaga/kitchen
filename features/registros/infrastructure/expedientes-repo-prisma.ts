import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { dbEmpresa, prisma, registrarAuditoria } from "@/shared/db";
import { env } from "@/shared/env";
import { ErrorDominio, type Ctx } from "@/shared/kernel";
import {
  construirClaveExpediente,
  crearUrlFirmadaLecturaR2,
  subirBufferR2,
} from "@/shared/storage";
import type {
  CampoPlantillaDTO,
  ExpedienteDTO,
  GenerarExpedienteInput,
} from "../api/tipos";
import {
  generarQrDataUrl,
  renderizarExpedientePdfBuffer,
  type RegistroExpedientePdf,
} from "./expediente-pdf";

function formatearFechaHoraLima(fecha: Date): string {
  const lima = new Date(fecha.getTime() - 5 * 60 * 60 * 1000);
  const yyyy = lima.getUTCFullYear();
  const mm = String(lima.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(lima.getUTCDate()).padStart(2, "0");
  const hh = String(lima.getUTCHours()).padStart(2, "0");
  const min = String(lima.getUTCMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function formatearValorCampo(campo: CampoPlantillaDTO, raw: unknown): string {
  if (raw === null || raw === undefined || raw === "") return "—";
  if (campo.tipo === "verificacion") {
    return raw === "si" ? "Cumple" : raw === "no" ? "No cumple" : String(raw);
  }
  if (campo.tipo === "numero") {
    return `${raw}${campo.unidad ? ` ${campo.unidad}` : ""}`;
  }
  if (campo.tipo === "persona_checklist" && typeof raw === "object") {
    const entradas = Object.entries(raw as Record<string, Record<string, unknown>>);
    const total = entradas.length;
    const incumplimientos = entradas.filter(([, checks]) =>
      Object.values(checks ?? {}).includes("no"),
    ).length;
    return `${total} persona(s) · ${incumplimientos === 0 ? "Todo conforme" : `${incumplimientos} con observación`}`;
  }
  return String(raw);
}

export async function generarYGuardarExpedientePdf(
  ctx: Ctx,
  input: GenerarExpedienteInput,
): Promise<ExpedienteDTO> {
  if (input.desde > input.hasta) {
    throw ErrorDominio.validacion(
      "La fecha inicial no puede ser posterior a la fecha final.",
    );
  }

  const db = dbEmpresa(ctx.empresaId);
  const inicio = new Date(`${input.desde}T00:00:00-05:00`);
  const fin = new Date(`${input.hasta}T23:59:59.999-05:00`);

  const [empresa, generador, registrosRaw] = await Promise.all([
    db.empresa.findUnique({
      where: { id: ctx.empresaId },
      select: { nombre: true, ruc: true, documentoTitular: true },
    }),
    db.user.findUnique({
      where: { id: ctx.usuarioId },
      select: { name: true },
    }),
    db.registro.findMany({
      where: {
        estado: "FIRMADO",
        firmadoEn: { gte: inicio, lte: fin },
        ...(input.plantillasIds && input.plantillasIds.length > 0
          ? { plantillaId: { in: [...input.plantillasIds] } }
          : {}),
      },
      orderBy: { firmadoEn: "asc" },
      include: {
        plantilla: true,
        area: { select: { nombre: true } },
        equipo: { select: { nombre: true } },
        accionCorrectiva: {
          include: { vistoBuenoPor: { select: { name: true } } },
        },
        firmas: {
          where: { tipo: { in: ["OPERARIO", "CORRECCION"] } },
          orderBy: { firmadoEn: "desc" },
          take: 1,
          include: { usuario: { select: { name: true } } },
        },
        _count: { select: { evidencias: true } },
      },
    }),
  ]);

  if (!empresa) {
    throw ErrorDominio.noEncontrado("No se encontró la empresa.");
  }

  const expedienteId = `exp_${randomBytes(10).toString("hex")}`;
  const baseUrl = env.BETTER_AUTH_URL.replace(/\/$/, "");
  const ahora = new Date();

  const registrosPdf: RegistroExpedientePdf[] = await Promise.all(
    registrosRaw.map(async (r) => {
      const campos = Array.isArray(r.plantilla.campos)
        ? (r.plantilla.campos as unknown as CampoPlantillaDTO[])
        : [];
      const valoresObj =
        typeof r.valores === "object" && r.valores !== null && !Array.isArray(r.valores)
          ? (r.valores as Record<string, unknown>)
          : {};

      const urlVerificacion = `${baseUrl}/verificar/${encodeURIComponent(r.codigoVerificacion)}`;
      const qrDataUrl = await generarQrDataUrl(urlVerificacion);

      return {
        codigoVerificacion: r.codigoVerificacion,
        plantillaCodigo: r.plantilla.codigo,
        plantillaNombre: r.plantilla.nombre,
        plantillaNorma: r.plantilla.norma,
        plantillaVersion: r.plantillaVersion,
        titulo: r.titulo,
        areaNombre: r.area?.nombre ?? null,
        equipoNombre: r.equipo?.nombre ?? null,
        version: r.version,
        fueraDeRango: r.fueraDeRango,
        valores: campos.map((c) => ({
          etiqueta: c.etiqueta,
          valor: formatearValorCampo(c, valoresObj[c.clave]),
        })),
        accionCorrectiva: r.accionCorrectiva
          ? {
              descripcion: r.accionCorrectiva.descripcion,
              medidaInmediata: r.accionCorrectiva.medidaInmediata,
              estadoVistoBueno: r.accionCorrectiva.estadoVistoBueno,
              vistoBuenoPor: r.accionCorrectiva.vistoBuenoPor?.name ?? null,
            }
          : null,
        firmanteNombre: r.firmas[0]?.usuario.name ?? "Sin firmante",
        firmadoEnLima: formatearFechaHoraLima(r.firmadoEn),
        hash: r.firmas[0]?.hash ?? "",
        cantidadEvidencias: r._count.evidencias,
        urlVerificacion,
        qrDataUrl,
      };
    }),
  );

  const buffer = await renderizarExpedientePdfBuffer({
    expedienteId,
    empresaNombre: empresa.nombre,
    empresaRuc: empresa.ruc,
    empresaDocumento: empresa.documentoTitular,
    rangoDesde: input.desde,
    rangoHasta: input.hasta,
    generadoEnLima: formatearFechaHoraLima(ahora),
    generadoPorNombre: generador?.name ?? "Sistema",
    registros: registrosPdf,
  });

  const sha256 = createHash("sha256").update(buffer).digest("hex");
  const storagePath = construirClaveExpediente(ctx.empresaId, expedienteId);

  await subirBufferR2({
    key: storagePath,
    body: buffer,
    contentType: "application/pdf",
  });

  await prisma.$transaction(async (tx) => {
    await tx.expediente.create({
      data: {
        id: expedienteId,
        empresaId: ctx.empresaId,
        generadoPorId: ctx.usuarioId,
        rangoDesde: input.desde,
        rangoHasta: input.hasta,
        plantillasIds: input.plantillasIds ? [...input.plantillasIds] : [],
        totalRegistros: registrosPdf.length,
        storagePath,
        sha256,
        creadoEn: ahora,
      },
    });

    await registrarAuditoria(tx, {
      empresaId: ctx.empresaId,
      usuarioId: ctx.usuarioId,
      accion: "EXPEDIENTE_GENERADO",
      entidad: "Expediente",
      entidadId: expedienteId,
      detalle: {
        rangoDesde: input.desde,
        rangoHasta: input.hasta,
        totalRegistros: registrosPdf.length,
        sha256,
      },
    });
  });

  return {
    id: expedienteId,
    urlDescarga: `/api/expedientes/${expedienteId}`,
    totalRegistros: registrosPdf.length,
    rangoDesde: input.desde,
    rangoHasta: input.hasta,
    generadoEn: ahora.toISOString(),
  };
}

export async function obtenerUrlDescargaExpediente(
  ctx: Ctx,
  expedienteId: string,
): Promise<{ readonly url: string; readonly nombreArchivo: string } | null> {
  const db = dbEmpresa(ctx.empresaId);
  const exp = await db.expediente.findUnique({
    where: { id: expedienteId },
  });
  if (!exp) return null;

  await registrarAuditoria(prisma, {
    empresaId: ctx.empresaId,
    usuarioId: ctx.usuarioId,
    accion: "EXPEDIENTE_DESCARGADO",
    entidad: "Expediente",
    entidadId: exp.id,
    detalle: {
      rangoDesde: exp.rangoDesde,
      rangoHasta: exp.rangoHasta,
      totalRegistros: exp.totalRegistros,
    },
  });

  const url = await crearUrlFirmadaLecturaR2({
    key: exp.storagePath,
    expiraSegundos: 300,
  });
  return {
    url,
    nombreArchivo: `expediente-${exp.rangoDesde}-a-${exp.rangoHasta}.pdf`,
  };
}
