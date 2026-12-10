import "server-only";
import { dbEmpresa, Prisma, prisma } from "@/shared/db";
import type {
  CampoPlantillaDTO,
  CategoriaPlantilla,
  EstadoRegistro,
  EstadoTarea,
  EstadoVistoBueno,
  EvidenciaDTO,
  EvidenciaGaleriaDTO,
  FiltrosRegistros,
  PanelDuenoDTO,
  PlantillaDetalleDTO,
  PlantillaResumenDTO,
  RegistroDetalleDTO,
  RegistroResumenDTO,
  TareaHoyDTO,
  VersionRegistroDTO,
} from "../api/tipos";
import type {
  RegistrosRepositorio,
  StorageEvidencias,
  VerificacionPublicaRepositorio,
} from "../application/puertos";
import { storageEvidenciasR2 } from "./storage-r2-adapter";

async function firmarUrlLecturaSegura(
  storage: StorageEvidencias,
  storagePath: string,
): Promise<string> {
  try {
    return await storage.crearUrlLectura(storagePath);
  } catch {
    return "";
  }
}

function mapPlantillaResumen(p: {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  norma: string | null;
  bloqueadaPorNorma: boolean;
  version: number;
  categoria: string;
  icono: string;
  frecuencia: string;
  horarios: string[];
  fotoObligatoria: boolean;
  activa: boolean;
}): PlantillaResumenDTO {
  return {
    id: p.id,
    codigo: p.codigo,
    nombre: p.nombre,
    descripcion: p.descripcion,
    norma: p.norma,
    bloqueadaPorNorma: p.bloqueadaPorNorma,
    version: p.version,
    categoria: p.categoria as CategoriaPlantilla,
    icono: p.icono,
    frecuencia: p.frecuencia as PlantillaResumenDTO["frecuencia"],
    horarios: p.horarios,
    fotoObligatoria: p.fotoObligatoria,
    activa: p.activa,
  };
}

function parseCampos(raw: Prisma.JsonValue): CampoPlantillaDTO[] {
  return Array.isArray(raw) ? (raw as unknown as CampoPlantillaDTO[]) : [];
}

function parseValores(raw: Prisma.JsonValue): Record<string, unknown> {
  return typeof raw === "object" && raw !== null && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

export function crearRegistrosRepoPrisma(
  empresaId: string,
  storage: StorageEvidencias = storageEvidenciasR2,
): RegistrosRepositorio {
  const db = dbEmpresa(empresaId);

  return {
    async listarPlantillas(): Promise<PlantillaResumenDTO[]> {
      const filas = await db.plantilla.findMany({
        where: { activa: true },
        orderBy: [{ categoria: "asc" }, { nombre: "asc" }],
      });
      return filas.map(mapPlantillaResumen);
    },

    async obtenerPlantilla(plantillaId): Promise<PlantillaDetalleDTO | null> {
      const fila = await db.plantilla.findUnique({
        where: { id: plantillaId },
      });
      if (!fila) return null;
      return {
        ...mapPlantillaResumen(fila),
        campos: parseCampos(fila.campos),
      };
    },

    async listarPlantillasProgramables() {
      const filas = await db.plantilla.findMany({
        where: { activa: true, frecuencia: { not: "A_DEMANDA" } },
        select: {
          id: true,
          nombre: true,
          categoria: true,
          frecuencia: true,
          horarios: true,
        },
      });
      return filas.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        categoria: p.categoria as CategoriaPlantilla,
        frecuencia: p.frecuencia as PlantillaResumenDTO["frecuencia"],
        horarios: p.horarios,
      }));
    },

    async listarEquiposProgramables() {
      const filas = await db.equipo.findMany({
        where: { activo: true },
        select: {
          id: true,
          nombre: true,
          areaId: true,
          tipo: true,
          tMin: true,
          tMax: true,
        },
        orderBy: { nombre: "asc" },
      });
      return filas.map((e) => ({
        id: e.id,
        nombre: e.nombre,
        areaId: e.areaId,
        tipo: e.tipo,
        tMin: Number(e.tMin),
        tMax: Number(e.tMax),
      }));
    },

    async listarAreasProgramables() {
      return db.area.findMany({
        where: { activo: true },
        select: { id: true, nombre: true },
        orderBy: { nombre: "asc" },
      });
    },

    async obtenerEquipoRango(equipoId) {
      const eq = await db.equipo.findUnique({
        where: { id: equipoId },
        include: { area: { select: { nombre: true } } },
      });
      if (!eq) return null;
      return {
        id: eq.id,
        nombre: eq.nombre,
        areaId: eq.areaId,
        areaNombre: eq.area.nombre,
        rango: { tMin: Number(eq.tMin), tMax: Number(eq.tMax) },
      };
    },

    async asegurarTareasDelDia(blueprints) {
      if (blueprints.length === 0) return;
      await db.tarea.createMany({
        data: blueprints.map((b) => ({
          empresaId,
          plantillaId: b.plantillaId,
          areaId: b.areaId,
          equipoId: b.equipoId,
          fecha: b.fecha,
          horaProgramada: b.horaProgramada,
          claveProgramacion: b.claveProgramacion,
          titulo: b.titulo,
          subtitulo: b.subtitulo,
          venceEn: b.venceEn,
          estado: "PENDIENTE",
        })),
        skipDuplicates: true,
      });
    },

    async marcarTareasVencidas(ahora) {
      const res = await db.tarea.updateMany({
        where: {
          estado: "PENDIENTE",
          venceEn: { lt: ahora },
        },
        data: { estado: "VENCIDA" },
      });
      return res.count;
    },

    async listarTareasPorFecha(fecha): Promise<TareaHoyDTO[]> {
      const filas = await db.tarea.findMany({
        where: { fecha },
        orderBy: [{ horaProgramada: "asc" }, { titulo: "asc" }],
        include: {
          plantilla: {
            select: {
              codigo: true,
              nombre: true,
              version: true,
              categoria: true,
              icono: true,
            },
          },
          area: { select: { nombre: true } },
          equipo: { select: { nombre: true } },
          registros: {
            where: { estado: "FIRMADO" },
            orderBy: { version: "desc" },
            take: 1,
            select: { id: true, fueraDeRango: true },
          },
        },
      });

      return filas.map((t) => ({
        id: t.id,
        plantillaId: t.plantillaId,
        plantillaCodigo: t.plantilla.codigo,
        plantillaNombre: t.plantilla.nombre,
        plantillaVersion: t.plantilla.version,
        categoria: t.plantilla.categoria as CategoriaPlantilla,
        titulo: t.titulo,
        subtitulo: t.subtitulo,
        icono: t.plantilla.icono,
        areaId: t.areaId,
        areaNombre: t.area?.nombre ?? null,
        equipoId: t.equipoId,
        equipoNombre: t.equipo?.nombre ?? null,
        horaProgramada: t.horaProgramada,
        venceEn: t.venceEn.toISOString(),
        estado: t.estado as EstadoTarea,
        registroId: t.registros[0]?.id ?? null,
        fueraDeRango: t.registros[0]?.fueraDeRango ?? false,
      }));
    },

    async obtenerTarea(tareaId): Promise<TareaHoyDTO | null> {
      const t = await db.tarea.findUnique({
        where: { id: tareaId },
        include: {
          plantilla: {
            select: {
              codigo: true,
              nombre: true,
              version: true,
              categoria: true,
              icono: true,
            },
          },
          area: { select: { nombre: true } },
          equipo: { select: { nombre: true } },
          registros: {
            where: { estado: "FIRMADO" },
            orderBy: { version: "desc" },
            take: 1,
            select: { id: true, fueraDeRango: true },
          },
        },
      });
      if (!t) return null;
      return {
        id: t.id,
        plantillaId: t.plantillaId,
        plantillaCodigo: t.plantilla.codigo,
        plantillaNombre: t.plantilla.nombre,
        plantillaVersion: t.plantilla.version,
        categoria: t.plantilla.categoria as CategoriaPlantilla,
        titulo: t.titulo,
        subtitulo: t.subtitulo,
        icono: t.plantilla.icono,
        areaId: t.areaId,
        areaNombre: t.area?.nombre ?? null,
        equipoId: t.equipoId,
        equipoNombre: t.equipo?.nombre ?? null,
        horaProgramada: t.horaProgramada,
        venceEn: t.venceEn.toISOString(),
        estado: t.estado as EstadoTarea,
        registroId: t.registros[0]?.id ?? null,
        fueraDeRango: t.registros[0]?.fueraDeRango ?? false,
      };
    },

    async guardarEvidenciaConfirmada(datos) {
      const creada = await prisma.$transaction(async (tx) => {
        const ev = await tx.evidencia.create({
          data: {
            id: datos.id,
            empresaId,
            subidaPorId: datos.usuarioId,
            tipo: datos.tipo,
            storagePath: datos.storagePath,
            contentType: datos.contentType,
            tamanoBytes: datos.tamanoBytes,
            sha256: datos.sha256,
            tomadaEn: datos.tomadaEn,
          },
        });

        await tx.auditoria.create({
          data: {
            empresaId,
            usuarioId: datos.usuarioId,
            accion: "EVIDENCIA_CONFIRMADA",
            entidad: "Evidencia",
            entidadId: ev.id,
            detalle: {
              storagePath: ev.storagePath,
              sha256: ev.sha256,
              tamanoBytes: ev.tamanoBytes,
            },
          },
        });

        return ev;
      });

      return {
        id: creada.id,
        tipo: creada.tipo as EvidenciaDTO["tipo"],
        storagePath: creada.storagePath,
        contentType: creada.contentType,
        tamanoBytes: creada.tamanoBytes,
        sha256: creada.sha256,
        tomadaEn: creada.tomadaEn.toISOString(),
      };
    },

    async obtenerEvidenciasPorIds(ids) {
      const filas = await db.evidencia.findMany({
        where: { id: { in: [...ids] } },
        select: {
          id: true,
          storagePath: true,
          sha256: true,
          tipo: true,
          registroId: true,
        },
      });
      return filas.map((e) => ({
        id: e.id,
        storagePath: e.storagePath,
        sha256: e.sha256,
        tipo: e.tipo as "REGISTRO" | "ACCION_CORRECTIVA",
        registroId: e.registroId,
      }));
    },

    async crearRegistroFirmado(datos) {
      const registroId = await prisma.$transaction(async (tx) => {
        const reg = await tx.registro.create({
          data: {
            empresaId,
            codigoVerificacion: datos.codigoVerificacion,
            plantillaId: datos.plantillaId,
            plantillaVersion: datos.plantillaVersion,
            tareaId: datos.tareaId,
            areaId: datos.areaId,
            equipoId: datos.equipoId,
            titulo: datos.titulo,
            valores: datos.valores as Prisma.InputJsonValue,
            fueraDeRango: datos.fueraDeRango,
            version: 1,
            estado: "FIRMADO",
            firmadoEn: datos.firmadoEn,
          },
        });

        if (datos.evidenciasIds.length > 0) {
          await tx.evidencia.updateMany({
            where: { id: { in: [...datos.evidenciasIds] }, empresaId },
            data: { registroId: reg.id },
          });
        }

        if (datos.accionCorrectiva) {
          const ac = await tx.accionCorrectiva.create({
            data: {
              empresaId,
              registroId: reg.id,
              descripcion: datos.accionCorrectiva.descripcion,
              medidaInmediata: datos.accionCorrectiva.medidaInmediata,
              estadoVistoBueno: "PENDIENTE",
            },
          });

          if (datos.accionCorrectiva.evidenciasIds.length > 0) {
            await tx.evidencia.updateMany({
              where: {
                id: { in: [...datos.accionCorrectiva.evidenciasIds] },
                empresaId,
              },
              data: {
                registroId: reg.id,
                accionCorrectivaId: ac.id,
                tipo: "ACCION_CORRECTIVA",
              },
            });
          }
        }

        await tx.firma.create({
          data: {
            empresaId,
            registroId: reg.id,
            usuarioId: datos.usuarioId,
            tipo: "OPERARIO",
            firmadoEn: datos.firmadoEn,
            hash: datos.hash,
            dispositivo: datos.dispositivo,
          },
        });

        if (datos.tareaId) {
          await tx.tarea.update({
            where: { id: datos.tareaId, empresaId },
            data: { estado: "HECHA" },
          });
        }

        await tx.auditoria.create({
          data: {
            empresaId,
            usuarioId: datos.usuarioId,
            accion: "REGISTRO_FIRMADO",
            entidad: "Registro",
            entidadId: reg.id,
            detalle: {
              codigoVerificacion: reg.codigoVerificacion,
              plantillaVersion: reg.plantillaVersion,
              fueraDeRango: reg.fueraDeRango,
              hash: datos.hash,
            },
          },
        });

        return reg.id;
      });

      return { registroId };
    },

    async obtenerRegistroParaCorreccion(registroId) {
      const reg = await db.registro.findUnique({
        where: { id: registroId },
        include: { plantilla: { select: { codigo: true } } },
      });
      if (!reg) return null;
      return {
        id: reg.id,
        estado: reg.estado as EstadoRegistro,
        version: reg.version,
        plantillaId: reg.plantillaId,
        plantillaCodigo: reg.plantilla.codigo,
        plantillaVersion: reg.plantillaVersion,
        areaId: reg.areaId,
        equipoId: reg.equipoId,
        tareaId: reg.tareaId,
        titulo: reg.titulo,
      };
    },

    async crearCorreccionFirmada(datos) {
      const registroId = await prisma.$transaction(async (tx) => {
        await tx.registro.update({
          where: { id: datos.registroOriginalId, empresaId },
          data: { estado: "REEMPLAZADO" },
        });

        const nuevo = await tx.registro.create({
          data: {
            empresaId,
            codigoVerificacion: datos.codigoVerificacion,
            plantillaId: datos.plantillaId,
            plantillaVersion: datos.plantillaVersion,
            tareaId: datos.tareaId,
            areaId: datos.areaId,
            equipoId: datos.equipoId,
            titulo: datos.titulo,
            valores: datos.valores as Prisma.InputJsonValue,
            fueraDeRango: datos.fueraDeRango,
            version: datos.nuevaVersion,
            reemplazaAId: datos.registroOriginalId,
            motivoCorreccion: datos.motivo,
            estado: "FIRMADO",
            firmadoEn: datos.firmadoEn,
          },
        });

        if (datos.evidenciasIds.length > 0) {
          await tx.evidencia.updateMany({
            where: { id: { in: [...datos.evidenciasIds] }, empresaId },
            data: { registroId: nuevo.id },
          });
        }

        if (datos.accionCorrectiva) {
          const ac = await tx.accionCorrectiva.create({
            data: {
              empresaId,
              registroId: nuevo.id,
              descripcion: datos.accionCorrectiva.descripcion,
              medidaInmediata: datos.accionCorrectiva.medidaInmediata,
              estadoVistoBueno: "PENDIENTE",
            },
          });

          if (datos.accionCorrectiva.evidenciasIds.length > 0) {
            await tx.evidencia.updateMany({
              where: {
                id: { in: [...datos.accionCorrectiva.evidenciasIds] },
                empresaId,
              },
              data: {
                registroId: nuevo.id,
                accionCorrectivaId: ac.id,
                tipo: "ACCION_CORRECTIVA",
              },
            });
          }
        }

        await tx.firma.create({
          data: {
            empresaId,
            registroId: nuevo.id,
            usuarioId: datos.usuarioId,
            tipo: "CORRECCION",
            firmadoEn: datos.firmadoEn,
            hash: datos.hash,
            dispositivo: datos.dispositivo,
          },
        });

        await tx.auditoria.create({
          data: {
            empresaId,
            usuarioId: datos.usuarioId,
            accion: "REGISTRO_CORREGIDO",
            entidad: "Registro",
            entidadId: nuevo.id,
            detalle: {
              reemplazaAId: datos.registroOriginalId,
              version: datos.nuevaVersion,
              motivo: datos.motivo,
              hash: datos.hash,
            },
          },
        });

        return nuevo.id;
      });

      return { registroId };
    },

    async obtenerRegistroParaVistoBueno(registroId) {
      const reg = await db.registro.findUnique({
        where: { id: registroId },
        include: {
          accionCorrectiva: { select: { id: true } },
          firmas: {
            orderBy: { firmadoEn: "desc" },
            take: 1,
            select: { hash: true },
          },
        },
      });
      if (!reg) return null;
      return {
        id: reg.id,
        estado: reg.estado as EstadoRegistro,
        codigoVerificacion: reg.codigoVerificacion,
        accionCorrectivaId: reg.accionCorrectiva?.id ?? null,
        hashActual: reg.firmas[0]?.hash ?? "",
      };
    },

    async registrarVistoBueno(datos) {
      await prisma.$transaction(async (tx) => {
        await tx.accionCorrectiva.update({
          where: { id: datos.accionCorrectivaId, empresaId },
          data: {
            estadoVistoBueno: datos.decision,
            vistoBuenoPorId: datos.usuarioId,
            vistoBuenoEn: datos.firmadoEn,
            vistoBuenoComentario: datos.comentario,
          },
        });

        await tx.firma.create({
          data: {
            empresaId,
            registroId: datos.registroId,
            usuarioId: datos.usuarioId,
            tipo: "VISTO_BUENO",
            firmadoEn: datos.firmadoEn,
            hash: datos.hash,
            dispositivo: datos.dispositivo,
          },
        });

        await tx.auditoria.create({
          data: {
            empresaId,
            usuarioId: datos.usuarioId,
            accion: "VISTO_BUENO_REGISTRADO",
            entidad: "AccionCorrectiva",
            entidadId: datos.accionCorrectivaId,
            detalle: {
              registroId: datos.registroId,
              decision: datos.decision,
              comentario: datos.comentario,
              hash: datos.hash,
            },
          },
        });
      });
    },

    async listarRegistros(filtros?: FiltrosRegistros): Promise<RegistroResumenDTO[]> {
      const where: Prisma.RegistroWhereInput = {
        ...(filtros?.plantillaId ? { plantillaId: filtros.plantillaId } : {}),
        ...(filtros?.categoria
          ? { plantilla: { categoria: filtros.categoria } }
          : {}),
        ...(filtros?.soloFueraDeRango ? { fueraDeRango: true } : {}),
        ...(filtros?.soloPendientesVistoBueno
          ? { accionCorrectiva: { estadoVistoBueno: "PENDIENTE" } }
          : {}),
        ...(!filtros?.incluirReemplazados ? { estado: "FIRMADO" } : {}),
        ...(filtros?.desde || filtros?.hasta
          ? {
              firmadoEn: {
                ...(filtros.desde
                  ? { gte: new Date(`${filtros.desde}T00:00:00-05:00`) }
                  : {}),
                ...(filtros.hasta
                  ? { lte: new Date(`${filtros.hasta}T23:59:59.999-05:00`) }
                  : {}),
              },
            }
          : {}),
        ...(filtros?.busqueda
          ? {
              OR: [
                { titulo: { contains: filtros.busqueda, mode: "insensitive" } },
                {
                  codigoVerificacion: {
                    contains: filtros.busqueda,
                    mode: "insensitive",
                  },
                },
                {
                  plantilla: {
                    nombre: { contains: filtros.busqueda, mode: "insensitive" },
                  },
                },
              ],
            }
          : {}),
      };

      const filas = await db.registro.findMany({
        where,
        orderBy: { firmadoEn: "desc" },
        take: 200,
        include: {
          plantilla: { select: { codigo: true, nombre: true, categoria: true } },
          area: { select: { nombre: true } },
          equipo: { select: { nombre: true } },
          accionCorrectiva: { select: { estadoVistoBueno: true } },
          firmas: {
            where: { tipo: { in: ["OPERARIO", "CORRECCION"] } },
            orderBy: { firmadoEn: "desc" },
            take: 1,
            include: { usuario: { select: { name: true } } },
          },
          _count: { select: { evidencias: true } },
        },
      });

      return filas.map((r) => ({
        id: r.id,
        codigoVerificacion: r.codigoVerificacion,
        plantillaId: r.plantillaId,
        plantillaCodigo: r.plantilla.codigo,
        plantillaNombre: r.plantilla.nombre,
        plantillaVersion: r.plantillaVersion,
        categoria: r.plantilla.categoria as CategoriaPlantilla,
        titulo: r.titulo,
        areaNombre: r.area?.nombre ?? null,
        equipoNombre: r.equipo?.nombre ?? null,
        estado: r.estado as EstadoRegistro,
        version: r.version,
        fueraDeRango: r.fueraDeRango,
        tieneAccionCorrectiva: r.accionCorrectiva !== null,
        vistoBuenoEstado: (r.accionCorrectiva?.estadoVistoBueno ??
          "NO_APLICA") as EstadoVistoBueno,
        firmanteNombre: r.firmas[0]?.usuario.name ?? "Sin firmante",
        firmadoEn: r.firmadoEn.toISOString(),
        cantidadEvidencias: r._count.evidencias,
      }));
    },

    async obtenerDetalleRegistro(registroId): Promise<RegistroDetalleDTO | null> {
      const r = await db.registro.findUnique({
        where: { id: registroId },
        include: {
          plantilla: true,
          area: { select: { nombre: true } },
          equipo: { select: { nombre: true } },
          evidencias: { orderBy: { tomadaEn: "asc" } },
          accionCorrectiva: {
            include: {
              vistoBuenoPor: { select: { name: true } },
              evidencias: { orderBy: { tomadaEn: "asc" } },
            },
          },
          firmas: {
            orderBy: { firmadoEn: "asc" },
            include: { usuario: { select: { name: true, rol: true } } },
          },
        },
      });
      if (!r) return null;

      // Reconstruir cadena completa de versiones (anteriores y posteriores)
      const cadena: VersionRegistroDTO[] = [];
      const incluirEnCadena = (item: {
        id: string;
        version: number;
        estado: string;
        motivoCorreccion: string | null;
        firmadoEn: Date;
        firmas: { hash: string; usuario: { name: string } }[];
      }) => {
        cadena.push({
          id: item.id,
          version: item.version,
          estado: item.estado as EstadoRegistro,
          motivoCorreccion: item.motivoCorreccion,
          firmanteNombre: item.firmas[0]?.usuario.name ?? "Sin firmante",
          firmadoEn: item.firmadoEn.toISOString(),
          hash: item.firmas[0]?.hash ?? "",
        });
      };

      // Retroceder hasta v1
      let prevId = r.reemplazaAId;
      const previos: VersionRegistroDTO[] = [];
      while (prevId) {
        const ant = await db.registro.findUnique({
          where: { id: prevId },
          include: {
            firmas: {
              where: { tipo: { in: ["OPERARIO", "CORRECCION"] } },
              take: 1,
              include: { usuario: { select: { name: true } } },
            },
          },
        });
        if (!ant) break;
        previos.unshift({
          id: ant.id,
          version: ant.version,
          estado: ant.estado as EstadoRegistro,
          motivoCorreccion: ant.motivoCorreccion,
          firmanteNombre: ant.firmas[0]?.usuario.name ?? "Sin firmante",
          firmadoEn: ant.firmadoEn.toISOString(),
          hash: ant.firmas[0]?.hash ?? "",
        });
        prevId = ant.reemplazaAId;
      }
      cadena.push(...previos);

      const firmaPrincipal = r.firmas.find(
        (f) => f.tipo === "OPERARIO" || f.tipo === "CORRECCION",
      );
      incluirEnCadena({
        id: r.id,
        version: r.version,
        estado: r.estado,
        motivoCorreccion: r.motivoCorreccion,
        firmadoEn: r.firmadoEn,
        firmas: firmaPrincipal ? [firmaPrincipal] : [],
      });

      // Avanzar hacia correcciones posteriores
      let nextParentId = r.id;
      while (nextParentId) {
        const sig = await db.registro.findFirst({
          where: { reemplazaAId: nextParentId },
          include: {
            firmas: {
              where: { tipo: { in: ["OPERARIO", "CORRECCION"] } },
              take: 1,
              include: { usuario: { select: { name: true } } },
            },
          },
        });
        if (!sig) break;
        incluirEnCadena(sig);
        nextParentId = sig.id;
      }

      const evidenciasRegistro = await Promise.all(
        r.evidencias
          .filter((e) => e.tipo === "REGISTRO")
          .map(async (e): Promise<EvidenciaDTO> => ({
            id: e.id,
            tipo: "REGISTRO",
            storagePath: e.storagePath,
            urlLectura: await firmarUrlLecturaSegura(storage, e.storagePath),
            contentType: e.contentType,
            tamanoBytes: e.tamanoBytes,
            sha256: e.sha256,
            tomadaEn: e.tomadaEn.toISOString(),
          })),
      );

      const accionCorrectiva = r.accionCorrectiva
        ? {
            id: r.accionCorrectiva.id,
            descripcion: r.accionCorrectiva.descripcion,
            medidaInmediata: r.accionCorrectiva.medidaInmediata,
            estadoVistoBueno: r.accionCorrectiva
              .estadoVistoBueno as Exclude<EstadoVistoBueno, "NO_APLICA">,
            vistoBuenoPorNombre:
              r.accionCorrectiva.vistoBuenoPor?.name ?? null,
            vistoBuenoEn:
              r.accionCorrectiva.vistoBuenoEn?.toISOString() ?? null,
            vistoBuenoComentario: r.accionCorrectiva.vistoBuenoComentario,
            evidencias: await Promise.all(
              r.accionCorrectiva.evidencias.map(
                async (e): Promise<EvidenciaDTO> => ({
                  id: e.id,
                  tipo: "ACCION_CORRECTIVA",
                  storagePath: e.storagePath,
                  urlLectura: await firmarUrlLecturaSegura(
                    storage,
                    e.storagePath,
                  ),
                  contentType: e.contentType,
                  tamanoBytes: e.tamanoBytes,
                  sha256: e.sha256,
                  tomadaEn: e.tomadaEn.toISOString(),
                }),
              ),
            ),
          }
        : null;

      return {
        id: r.id,
        codigoVerificacion: r.codigoVerificacion,
        plantillaId: r.plantillaId,
        plantillaCodigo: r.plantilla.codigo,
        plantillaNombre: r.plantilla.nombre,
        plantillaVersion: r.plantillaVersion,
        categoria: r.plantilla.categoria as CategoriaPlantilla,
        titulo: r.titulo,
        areaNombre: r.area?.nombre ?? null,
        equipoNombre: r.equipo?.nombre ?? null,
        estado: r.estado as EstadoRegistro,
        version: r.version,
        fueraDeRango: r.fueraDeRango,
        tieneAccionCorrectiva: r.accionCorrectiva !== null,
        vistoBuenoEstado: (r.accionCorrectiva?.estadoVistoBueno ??
          "NO_APLICA") as EstadoVistoBueno,
        firmanteNombre: firmaPrincipal?.usuario.name ?? "Sin firmante",
        firmadoEn: r.firmadoEn.toISOString(),
        cantidadEvidencias: r.evidencias.length,
        valores: parseValores(r.valores),
        campos: parseCampos(r.plantilla.campos),
        motivoCorreccion: r.motivoCorreccion,
        reemplazaAId: r.reemplazaAId,
        evidencias: evidenciasRegistro,
        accionCorrectiva,
        firmas: r.firmas.map((f) => ({
          id: f.id,
          tipo: f.tipo as "OPERARIO" | "CORRECCION" | "VISTO_BUENO",
          usuarioId: f.usuarioId,
          usuarioNombre: f.usuario.name,
          usuarioRol: f.usuario.rol,
          firmadoEn: f.firmadoEn.toISOString(),
          hash: f.hash,
          dispositivo: f.dispositivo,
        })),
        versiones: cadena,
      };
    },

    async listarGaleriaEvidencias(filtros) {
      const filas = await db.evidencia.findMany({
        where: {
          registroId: { not: null },
          ...(filtros?.plantillaId
            ? { registro: { plantillaId: filtros.plantillaId } }
            : {}),
          ...(filtros?.soloFueraDeRango
            ? { registro: { fueraDeRango: true } }
            : {}),
          ...(filtros?.desde || filtros?.hasta
            ? {
                tomadaEn: {
                  ...(filtros.desde
                    ? { gte: new Date(`${filtros.desde}T00:00:00-05:00`) }
                    : {}),
                  ...(filtros.hasta
                    ? { lte: new Date(`${filtros.hasta}T23:59:59.999-05:00`) }
                    : {}),
                },
              }
            : {}),
        },
        orderBy: { tomadaEn: "desc" },
        take: 60,
        include: {
          subidaPor: { select: { name: true } },
          registro: {
            select: {
              id: true,
              titulo: true,
              fueraDeRango: true,
              plantilla: { select: { nombre: true } },
            },
          },
        },
      });

      return Promise.all(
        filas
          .filter((e) => e.registro !== null)
          .map(async (e): Promise<EvidenciaGaleriaDTO> => ({
            id: e.id,
            tipo: e.tipo as EvidenciaDTO["tipo"],
            storagePath: e.storagePath,
            urlLectura: await firmarUrlLecturaSegura(storage, e.storagePath),
            contentType: e.contentType,
            tamanoBytes: e.tamanoBytes,
            sha256: e.sha256,
            tomadaEn: e.tomadaEn.toISOString(),
            registroId: e.registro!.id,
            plantillaNombre: e.registro!.plantilla.nombre,
            tituloRegistro: e.registro!.titulo,
            firmanteNombre: e.subidaPor.name,
            fueraDeRango: e.registro!.fueraDeRango,
          })),
      );
    },

    async obtenerPanelDueno(fecha): Promise<PanelDuenoDTO> {
      const inicioDia = new Date(`${fecha}T00:00:00-05:00`);
      const finDia = new Date(`${fecha}T23:59:59.999-05:00`);

      const [tareas, registrosHoy, pendientesVB, ultimasEvidencias, recientes] =
        await Promise.all([
          this.listarTareasPorFecha(fecha),
          db.registro.findMany({
            where: {
              estado: "FIRMADO",
              firmadoEn: { gte: inicioDia, lte: finDia },
            },
            select: { id: true, fueraDeRango: true },
          }),
          db.accionCorrectiva.findMany({
            where: {
              estadoVistoBueno: "PENDIENTE",
              registro: { estado: "FIRMADO" },
            },
            orderBy: { creadoEn: "desc" },
            take: 10,
            include: {
              registro: {
                select: { id: true, titulo: true, firmadoEn: true },
              },
            },
          }),
          this.listarGaleriaEvidencias(),
          this.listarRegistros({ desde: fecha, hasta: fecha }),
        ]);

      const tareasTotal = tareas.length;
      const tareasHechas = tareas.filter((t) => t.estado === "HECHA").length;
      const tareasVencidas = tareas.filter((t) => t.estado === "VENCIDA").length;
      const cumplimientoPct =
        tareasTotal > 0 ? Math.round((100 * tareasHechas) / tareasTotal) : 100;
      const fueraDeRangoHoy = registrosHoy.filter((r) => r.fueraDeRango).length;

      const alertas: PanelDuenoDTO["alertas"][number][] = [
        ...pendientesVB.map((ac) => ({
          id: `vb_${ac.id}`,
          tipo: "VISTO_BUENO_PENDIENTE" as const,
          titulo: ac.registro.titulo,
          subtitulo: "Acción correctiva pendiente de visto bueno",
          hora: ac.registro.firmadoEn.toISOString(),
          href: `/registros/${ac.registro.id}`,
        })),
        ...tareas
          .filter((t) => t.estado === "VENCIDA")
          .slice(0, 10)
          .map((t) => ({
            id: `tar_${t.id}`,
            tipo: "VENCIDA" as const,
            titulo: t.titulo,
            subtitulo: `Programada a las ${t.horaProgramada} · vencida`,
            hora: t.horaProgramada,
            href: `/hoy`,
          })),
      ];

      return {
        fecha,
        cumplimientoPct,
        tareasHechas,
        tareasTotal,
        tareasVencidas,
        fueraDeRangoHoy,
        pendientesVistoBueno: pendientesVB.length,
        alertas,
        ultimasEvidencias: ultimasEvidencias.slice(0, 8),
        registrosRecientes: recientes.slice(0, 10),
      };
    },
  };
}

export const verificacionPublicaRepoPrisma: VerificacionPublicaRepositorio = {
  async buscarPorCodigo(codigoVerificacion) {
    const limpio = codigoVerificacion.trim().toUpperCase();
    if (!limpio) return null;

    const r = await prisma.registro.findUnique({
      where: { codigoVerificacion: limpio },
      include: {
        empresa: { select: { nombre: true, ruc: true } },
        plantilla: { select: { codigo: true, nombre: true, norma: true } },
        firmas: {
          where: { tipo: { in: ["OPERARIO", "CORRECCION"] } },
          orderBy: { firmadoEn: "desc" },
          take: 1,
          include: { usuario: { select: { name: true } } },
        },
        reemplazadoPor: { select: { codigoVerificacion: true } },
      },
    });
    if (!r) return null;

    return {
      valido: r.firmas.length > 0 && Boolean(r.firmas[0]?.hash),
      codigoVerificacion: r.codigoVerificacion,
      empresaNombre: r.empresa.nombre,
      empresaRuc: r.empresa.ruc,
      plantillaCodigo: r.plantilla.codigo,
      plantillaNombre: r.plantilla.nombre,
      plantillaNorma: r.plantilla.norma,
      version: r.version,
      estado: r.estado as EstadoRegistro,
      fueraDeRango: r.fueraDeRango,
      firmanteNombre: r.firmas[0]?.usuario.name ?? "Sin firmante",
      firmadoEn: r.firmadoEn.toISOString(),
      hash: r.firmas[0]?.hash ?? "",
      reemplazadoPorCodigo: r.reemplazadoPor?.codigoVerificacion ?? null,
    };
  },
};
