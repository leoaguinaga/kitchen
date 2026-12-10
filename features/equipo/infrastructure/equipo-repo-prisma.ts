import "server-only";
import { randomUUID } from "node:crypto";
import { dbEmpresa, Prisma, prisma, registrarAuditoria } from "@/shared/db";
import { ErrorDominio, type Rol } from "@/shared/kernel";
import type {
  AreaDTO,
  EquipoDTO,
  PerfilActualDTO,
  PersonaDTO,
  TipoEquipo,
} from "../api/tipos";
import type {
  EquipoRepositorio,
  EstadoPinUsuario,
  EstadoPrimerIngresoUsuario,
} from "../application/puertos";

function mapearErrorPrisma(error: unknown, mensajeConflicto: string): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    throw ErrorDominio.conflicto(mensajeConflicto);
  }
  throw error;
}

function mapPersona(u: {
  id: string;
  name: string;
  username: string | null;
  email: string;
  rol: string;
  activo: boolean;
  pinFirmaHash: string | null;
  primerIngresoPendiente: boolean;
  consentimientoDatosEn: Date | null;
  pinBloqueadoHasta: Date | null;
  ultimoIngresoEn: Date | null;
  createdAt: Date;
}): PersonaDTO {
  return {
    id: u.id,
    nombre: u.name,
    dni: u.username,
    email: u.email,
    rol: u.rol as Rol,
    activo: u.activo,
    tienePin: u.pinFirmaHash !== null,
    primerIngresoPendiente: u.primerIngresoPendiente,
    consentimientoDatosEn: u.consentimientoDatosEn?.toISOString() ?? null,
    pinBloqueadoHasta: u.pinBloqueadoHasta?.toISOString() ?? null,
    ultimoIngresoEn: u.ultimoIngresoEn?.toISOString() ?? null,
    creadoEn: u.createdAt.toISOString(),
  };
}

function mapArea(a: {
  id: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  _count: { equipos: number };
}): AreaDTO {
  return {
    id: a.id,
    nombre: a.nombre,
    descripcion: a.descripcion,
    activo: a.activo,
    cantidadEquipos: a._count.equipos,
  };
}

interface InfoPlantillaEquipo {
  readonly codigo: string;
  readonly nombre: string;
  readonly horarios: readonly string[];
}

interface PlantillasControlEquipo {
  readonly temperaturas: InfoPlantillaEquipo | null;
  readonly coccion: InfoPlantillaEquipo | null;
}

function resolverPlantillaParaEquipo(
  tipo: TipoEquipo,
  plantillas: PlantillasControlEquipo,
): InfoPlantillaEquipo | null {
  if (tipo === "HORNO") {
    return plantillas.coccion ?? plantillas.temperaturas;
  }
  return plantillas.temperaturas;
}

function mapEquipo(
  e: {
    id: string;
    nombre: string;
    codigo: string | null;
    tipo: string;
    areaId: string;
    area: { nombre: string };
    tMin: Prisma.Decimal;
    tMax: Prisma.Decimal;
    activo: boolean;
  },
  plantillas: PlantillasControlEquipo,
): EquipoDTO {
  const tipo = e.tipo as TipoEquipo;
  const plantilla = resolverPlantillaParaEquipo(tipo, plantillas);
  return {
    id: e.id,
    nombre: e.nombre,
    codigo: e.codigo,
    tipo,
    areaId: e.areaId,
    areaNombre: e.area.nombre,
    tMin: Number(e.tMin),
    tMax: Number(e.tMax),
    unidad: "C",
    horarios: plantilla ? [...plantilla.horarios] : [],
    plantillaCodigo: plantilla?.codigo ?? null,
    plantillaNombre: plantilla?.nombre ?? null,
    activo: e.activo,
  };
}

export function crearEquipoRepoPrisma(empresaId: string): EquipoRepositorio {
  const db = dbEmpresa(empresaId);

  async function obtenerPlantillasControl(): Promise<PlantillasControlEquipo> {
    const filas = await db.plantilla.findMany({
      where: {
        activa: true,
        categoria: { in: ["TEMPERATURAS", "COCCION_PCC"] },
      },
      orderBy: { version: "desc" },
      select: {
        codigo: true,
        nombre: true,
        categoria: true,
        horarios: true,
      },
    });

    const temperaturas =
      filas.find((p) => p.categoria === "TEMPERATURAS") ?? null;
    const coccion = filas.find((p) => p.categoria === "COCCION_PCC") ?? null;

    return {
      temperaturas: temperaturas
        ? {
            codigo: temperaturas.codigo,
            nombre: temperaturas.nombre,
            horarios: temperaturas.horarios,
          }
        : null,
      coccion: coccion
        ? {
            codigo: coccion.codigo,
            nombre: coccion.nombre,
            horarios: coccion.horarios,
          }
        : null,
    };
  }

  return {
    async obtenerPerfil(usuarioId): Promise<PerfilActualDTO | null> {
      const u = await db.user.findUnique({
        where: { id: usuarioId },
        include: { empresa: { select: { nombre: true } } },
      });
      if (!u) return null;

      return {
        id: u.id,
        nombre: u.name,
        dni: u.username,
        email: u.email,
        rol: u.rol as Rol,
        empresaId: u.empresaId,
        empresaNombre: u.empresa.nombre,
        tienePin: u.pinFirmaHash !== null,
        primerIngresoPendiente: u.primerIngresoPendiente,
        pendientes: {
          contrasena: u.cambioContrasenaPendiente,
          pin: u.pinFirmaHash === null,
          consentimiento: u.consentimientoDatosEn === null,
        },
        consentimientoDatosEn: u.consentimientoDatosEn?.toISOString() ?? null,
        activo: u.activo,
      };
    },

    async listarPersonas(): Promise<PersonaDTO[]> {
      const filas = await db.user.findMany({
        orderBy: [{ activo: "desc" }, { rol: "asc" }, { name: "asc" }],
      });
      return filas.map(mapPersona);
    },

    async obtenerPersona(personaId): Promise<PersonaDTO | null> {
      const fila = await db.user.findUnique({ where: { id: personaId } });
      return fila ? mapPersona(fila) : null;
    },

    async contarDuenosActivos(): Promise<number> {
      return db.user.count({
        where: { rol: "DUENO", activo: true, banned: { not: true } },
      });
    },

    async crearPersonaConCuenta(datos): Promise<PersonaDTO> {
      const userId = `usr_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
      const accountId = `acc_${randomUUID().replace(/-/g, "").slice(0, 16)}`;

      try {
        const creado = await prisma.$transaction(async (tx) => {
          const user = await tx.user.create({
            data: {
              id: userId,
              name: datos.nombre,
              username: datos.dni,
              displayUsername: datos.dni,
              email: datos.email,
              emailVerified: true,
              empresaId,
              rol: datos.rol,
              role: datos.rol === "DUENO" ? "admin" : "user",
              primerIngresoPendiente: true,
              cambioContrasenaPendiente: true,
              activo: true,
              banned: false,
            },
          });

          await tx.account.create({
            data: {
              id: accountId,
              accountId: user.id,
              providerId: "credential",
              userId: user.id,
              password: datos.passwordHash,
            },
          });

          await registrarAuditoria(tx, {
            empresaId,
            usuarioId: datos.actorUsuarioId,
            accion: "USUARIO_CREADO",
            entidad: "Usuario",
            entidadId: user.id,
            detalle: {
              rol: datos.rol,
              dni: datos.dni,
            },
          });

          return user;
        });

        return mapPersona(creado);
      } catch (error) {
        mapearErrorPrisma(
          error,
          "Ya existe una persona registrada con ese DNI o correo.",
        );
      }
    },

    async actualizarPersona(datos): Promise<PersonaDTO> {
      const persona = await db.user.findUnique({
        where: { id: datos.personaId },
        select: { id: true },
      });
      if (!persona) {
        throw ErrorDominio.noEncontrado("No se encontró la persona seleccionada.");
      }

      try {
        const actualizado = await prisma.$transaction(async (tx) => {
          const user = await tx.user.update({
            where: { id: persona.id, empresaId },
            data: {
              name: datos.nombre,
              ...(datos.dni !== undefined
                ? { username: datos.dni, displayUsername: datos.dni }
                : {}),
              ...(datos.email !== undefined ? { email: datos.email } : {}),
              rol: datos.rol,
              role: datos.rol === "DUENO" ? "admin" : "user",
              ...(datos.activo !== undefined
                ? { activo: datos.activo, banned: !datos.activo }
                : {}),
            },
          });

          let sesionesRevocadas = 0;
          if (datos.activo === false) {
            const borradas = await tx.session.deleteMany({
              where: { userId: persona.id },
            });
            sesionesRevocadas = borradas.count;
          }

          await registrarAuditoria(tx, {
            empresaId,
            usuarioId: datos.actorUsuarioId,
            accion: "USUARIO_ACTUALIZADO",
            entidad: "Usuario",
            entidadId: persona.id,
            detalle: {
              rol: datos.rol,
              ...(datos.activo !== undefined
                ? { activo: datos.activo, sesionesRevocadas }
                : {}),
            },
          });

          return user;
        });
        return mapPersona(actualizado);
      } catch (error) {
        mapearErrorPrisma(
          error,
          "Ese DNI o correo ya está asignado a otra persona.",
        );
      }
    },

    async cambiarEstadoPersona(datos) {
      const persona = await db.user.findUnique({
        where: { id: datos.personaId },
        select: { id: true },
      });
      if (!persona) {
        throw ErrorDominio.noEncontrado("No se encontró la persona seleccionada.");
      }

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: persona.id, empresaId },
          data: { activo: datos.activo, banned: !datos.activo },
        });

        let sesionesRevocadas = 0;
        if (!datos.activo) {
          const borradas = await tx.session.deleteMany({
            where: { userId: persona.id },
          });
          sesionesRevocadas = borradas.count;
        }

        await registrarAuditoria(tx, {
          empresaId,
          usuarioId: datos.actorUsuarioId,
          accion: datos.activo ? "USUARIO_REACTIVADO" : "USUARIO_DESACTIVADO",
          entidad: "Usuario",
          entidadId: persona.id,
          detalle: {
            activo: datos.activo,
            sesionesRevocadas,
          },
        });
      });

      return { personaId: datos.personaId, activo: datos.activo };
    },

    async restablecerAccesoPersona(datos) {
      // Verifica pertenencia a la empresa antes de operar sobre Account/Session
      const persona = await db.user.findUnique({
        where: { id: datos.personaId },
        select: { id: true },
      });
      if (!persona) {
        throw ErrorDominio.noEncontrado("No se encontró la persona seleccionada.");
      }

      const sesionesRevocadas = await prisma.$transaction(async (tx) => {
        if (datos.passwordHash) {
          const cuenta = await tx.account.findFirst({
            where: { userId: persona.id, providerId: "credential" },
            select: { id: true },
          });

          if (cuenta) {
            await tx.account.update({
              where: { id: cuenta.id },
              data: { password: datos.passwordHash },
            });
          } else {
            await tx.account.create({
              data: {
                id: `acc_${randomUUID().replace(/-/g, "").slice(0, 16)}`,
                accountId: persona.id,
                providerId: "credential",
                userId: persona.id,
                password: datos.passwordHash,
              },
            });
          }
        }

        await tx.user.update({
          where: { id: persona.id, empresaId },
          data: {
            ...(datos.passwordHash ? { cambioContrasenaPendiente: true } : {}),
            ...(datos.reiniciarPin ? { pinFirmaHash: null } : {}),
            ...(datos.desbloquearPin
              ? { pinIntentosFallidos: 0, pinBloqueadoHasta: null }
              : {}),
            ...(datos.marcarPrimerIngreso
              ? { primerIngresoPendiente: true }
              : {}),
          },
        });

        const borradas = await tx.session.deleteMany({
          where: { userId: persona.id },
        });

        await registrarAuditoria(tx, {
          empresaId,
          usuarioId: datos.actorUsuarioId,
          accion: "ACCESO_RESTABLECIDO",
          entidad: "Usuario",
          entidadId: persona.id,
          detalle: {
            contrasenaRestablecida: Boolean(datos.passwordHash),
            pinReiniciado: datos.reiniciarPin,
            pinDesbloqueado: datos.desbloquearPin,
            sesionesRevocadas: borradas.count,
          },
        });

        return borradas.count;
      });

      return { personaId: datos.personaId, sesionesRevocadas };
    },

    async obtenerEstadoPrimerIngreso(
      usuarioId,
    ): Promise<EstadoPrimerIngresoUsuario | null> {
      const u = await db.user.findUnique({
        where: { id: usuarioId },
        select: {
          id: true,
          activo: true,
          banned: true,
          cambioContrasenaPendiente: true,
          pinFirmaHash: true,
          consentimientoDatosEn: true,
        },
      });
      if (!u) return null;

      return {
        usuarioId: u.id,
        activo: u.activo && !u.banned,
        cambioContrasenaPendiente: u.cambioContrasenaPendiente,
        tienePin: u.pinFirmaHash !== null,
        tieneConsentimiento: u.consentimientoDatosEn !== null,
      };
    },

    async completarPrimerIngreso(datos) {
      const persona = await db.user.findUnique({
        where: { id: datos.usuarioId },
        select: { id: true, consentimientoDatosEn: true },
      });
      if (!persona) {
        throw ErrorDominio.noEncontrado("No se encontró tu cuenta de usuario.");
      }

      await prisma.$transaction(async (tx) => {
        if (datos.passwordHash !== undefined) {
          const cuenta = await tx.account.findFirst({
            where: { userId: persona.id, providerId: "credential" },
            select: { id: true },
          });

          if (cuenta) {
            await tx.account.update({
              where: { id: cuenta.id },
              data: { password: datos.passwordHash },
            });
          } else {
            await tx.account.create({
              data: {
                id: `acc_${randomUUID().replace(/-/g, "").slice(0, 16)}`,
                accountId: persona.id,
                providerId: "credential",
                userId: persona.id,
                password: datos.passwordHash,
              },
            });
          }
        }

        const consentimientoNuevo =
          persona.consentimientoDatosEn === null &&
          datos.consentimientoEn !== undefined;

        await tx.user.update({
          where: { id: persona.id, empresaId },
          data: {
            ...(datos.pinHash !== undefined
              ? {
                  pinFirmaHash: datos.pinHash,
                  pinIntentosFallidos: 0,
                  pinBloqueadoHasta: null,
                }
              : {}),
            ...(consentimientoNuevo
              ? { consentimientoDatosEn: datos.consentimientoEn }
              : {}),
            cambioContrasenaPendiente: false,
            primerIngresoPendiente: false,
          },
        });

        await registrarAuditoria(tx, {
          empresaId,
          usuarioId: persona.id,
          accion: "PRIMER_INGRESO_COMPLETADO",
          entidad: "Usuario",
          entidadId: persona.id,
          detalle: {
            contrasenaActualizada: datos.passwordHash !== undefined,
            pinActualizado: datos.pinHash !== undefined,
            consentimientoRegistrado: consentimientoNuevo,
          },
        });
      });
    },

    async obtenerEstadoPin(usuarioId): Promise<EstadoPinUsuario | null> {
      const u = await db.user.findUnique({
        where: { id: usuarioId },
        select: {
          id: true,
          activo: true,
          banned: true,
          pinFirmaHash: true,
          pinIntentosFallidos: true,
          pinBloqueadoHasta: true,
        },
      });
      if (!u) return null;

      return {
        usuarioId: u.id,
        activo: u.activo && !u.banned,
        pinFirmaHash: u.pinFirmaHash,
        pinIntentosFallidos: u.pinIntentosFallidos,
        pinBloqueadoHasta: u.pinBloqueadoHasta,
      };
    },

    async registrarFalloPin(usuarioId, intentos, bloqueadoHasta) {
      const persona = await db.user.findUnique({
        where: { id: usuarioId },
        select: { id: true },
      });
      if (!persona) return;

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: persona.id, empresaId },
          data: {
            pinIntentosFallidos: intentos,
            pinBloqueadoHasta: bloqueadoHasta,
          },
        });

        await registrarAuditoria(tx, {
          empresaId,
          usuarioId: persona.id,
          accion: bloqueadoHasta ? "PIN_BLOQUEADO" : "PIN_FALLIDO",
          entidad: "Usuario",
          entidadId: persona.id,
          detalle: {
            intentosFallidos: intentos,
            bloqueadoHasta: bloqueadoHasta?.toISOString() ?? null,
          },
        });
      });
    },

    async limpiarFallosPin(usuarioId) {
      await db.user.update({
        where: { id: usuarioId },
        data: { pinIntentosFallidos: 0, pinBloqueadoHasta: null },
      });
    },

    async actualizarPinHash(usuarioId, pinHash) {
      const persona = await db.user.findUnique({
        where: { id: usuarioId },
        select: { id: true },
      });
      if (!persona) {
        throw ErrorDominio.noEncontrado("No se encontró tu cuenta de usuario.");
      }

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: persona.id, empresaId },
          data: {
            pinFirmaHash: pinHash,
            pinIntentosFallidos: 0,
            pinBloqueadoHasta: null,
          },
        });

        await registrarAuditoria(tx, {
          empresaId,
          usuarioId: persona.id,
          accion: "PIN_ACTUALIZADO",
          entidad: "Usuario",
          entidadId: persona.id,
          detalle: {},
        });
      });
    },

    async listarAreas(): Promise<AreaDTO[]> {
      const filas = await db.area.findMany({
        orderBy: [{ activo: "desc" }, { nombre: "asc" }],
        include: { _count: { select: { equipos: true } } },
      });
      return filas.map(mapArea);
    },

    async obtenerArea(areaId): Promise<AreaDTO | null> {
      const fila = await db.area.findUnique({
        where: { id: areaId },
        include: { _count: { select: { equipos: true } } },
      });
      return fila ? mapArea(fila) : null;
    },

    async crearArea(datos): Promise<AreaDTO> {
      try {
        const creada = await prisma.$transaction(async (tx) => {
          const area = await tx.area.create({
            data: {
              empresaId,
              nombre: datos.nombre,
              descripcion: datos.descripcion,
            },
            include: { _count: { select: { equipos: true } } },
          });

          await registrarAuditoria(tx, {
            empresaId,
            usuarioId: datos.actorUsuarioId,
            accion: "AREA_CREADA",
            entidad: "Area",
            entidadId: area.id,
            detalle: { nombre: area.nombre },
          });

          return area;
        });
        return mapArea(creada);
      } catch (error) {
        mapearErrorPrisma(error, "Ya existe un área con ese nombre.");
      }
    },

    async actualizarArea(datos): Promise<AreaDTO> {
      const previa = await db.area.findUnique({
        where: { id: datos.areaId },
        select: { id: true, nombre: true, activo: true },
      });
      if (!previa) {
        throw ErrorDominio.noEncontrado("No se encontró el área seleccionada.");
      }

      try {
        const actualizada = await prisma.$transaction(async (tx) => {
          const area = await tx.area.update({
            where: { id: previa.id, empresaId },
            data: {
              nombre: datos.nombre,
              descripcion: datos.descripcion,
              ...(datos.activo !== undefined ? { activo: datos.activo } : {}),
            },
            include: { _count: { select: { equipos: true } } },
          });

          await registrarAuditoria(tx, {
            empresaId,
            usuarioId: datos.actorUsuarioId,
            accion: "AREA_ACTUALIZADA",
            entidad: "Area",
            entidadId: area.id,
            detalle: {
              anterior: { nombre: previa.nombre, activo: previa.activo },
              nuevo: { nombre: area.nombre, activo: area.activo },
            },
          });

          return area;
        });
        return mapArea(actualizada);
      } catch (error) {
        mapearErrorPrisma(error, "Ya existe un área con ese nombre.");
      }
    },

    async listarEquipos(filtros): Promise<EquipoDTO[]> {
      const [filas, plantillas] = await Promise.all([
        db.equipo.findMany({
          where: {
            ...(filtros?.areaId ? { areaId: filtros.areaId } : {}),
            ...(filtros?.soloActivos ? { activo: true } : {}),
          },
          orderBy: [{ activo: "desc" }, { nombre: "asc" }],
          include: { area: { select: { nombre: true } } },
        }),
        obtenerPlantillasControl(),
      ]);
      return filas.map((f) => mapEquipo(f, plantillas));
    },

    async obtenerEquipo(equipoId): Promise<EquipoDTO | null> {
      const [fila, plantillas] = await Promise.all([
        db.equipo.findUnique({
          where: { id: equipoId },
          include: { area: { select: { nombre: true } } },
        }),
        obtenerPlantillasControl(),
      ]);
      return fila ? mapEquipo(fila, plantillas) : null;
    },

    async crearEquipo(datos): Promise<EquipoDTO> {
      try {
        const [creado, plantillas] = await Promise.all([
          prisma.$transaction(async (tx) => {
            const equipo = await tx.equipo.create({
              data: {
                empresaId,
                areaId: datos.areaId,
                nombre: datos.nombre,
                codigo: datos.codigo,
                tipo: datos.tipo,
                tMin: new Prisma.Decimal(datos.tMin),
                tMax: new Prisma.Decimal(datos.tMax),
              },
              include: { area: { select: { nombre: true } } },
            });

            await registrarAuditoria(tx, {
              empresaId,
              usuarioId: datos.actorUsuarioId,
              accion: "EQUIPO_CREADO",
              entidad: "Equipo",
              entidadId: equipo.id,
              detalle: {
                nombre: equipo.nombre,
                tipo: equipo.tipo,
                areaId: equipo.areaId,
                tMin: datos.tMin,
                tMax: datos.tMax,
              },
            });

            return equipo;
          }),
          obtenerPlantillasControl(),
        ]);
        return mapEquipo(creado, plantillas);
      } catch (error) {
        mapearErrorPrisma(error, "Ya existe un equipo con ese nombre.");
      }
    },

    async actualizarEquipo(datos): Promise<EquipoDTO> {
      const previo = await db.equipo.findUnique({
        where: { id: datos.equipoId },
        select: {
          id: true,
          nombre: true,
          areaId: true,
          tipo: true,
          tMin: true,
          tMax: true,
          activo: true,
        },
      });
      if (!previo) {
        throw ErrorDominio.noEncontrado("No se encontró el equipo seleccionado.");
      }

      try {
        const [actualizado, plantillas] = await Promise.all([
          prisma.$transaction(async (tx) => {
            const equipo = await tx.equipo.update({
              where: { id: previo.id, empresaId },
              data: {
                areaId: datos.areaId,
                nombre: datos.nombre,
                codigo: datos.codigo,
                tipo: datos.tipo,
                tMin: new Prisma.Decimal(datos.tMin),
                tMax: new Prisma.Decimal(datos.tMax),
                ...(datos.activo !== undefined ? { activo: datos.activo } : {}),
              },
              include: { area: { select: { nombre: true } } },
            });

            await registrarAuditoria(tx, {
              empresaId,
              usuarioId: datos.actorUsuarioId,
              accion: "EQUIPO_ACTUALIZADO",
              entidad: "Equipo",
              entidadId: equipo.id,
              detalle: {
                anterior: {
                  nombre: previo.nombre,
                  areaId: previo.areaId,
                  tipo: previo.tipo,
                  tMin: Number(previo.tMin),
                  tMax: Number(previo.tMax),
                  activo: previo.activo,
                },
                nuevo: {
                  nombre: equipo.nombre,
                  areaId: equipo.areaId,
                  tipo: equipo.tipo,
                  tMin: datos.tMin,
                  tMax: datos.tMax,
                  activo: equipo.activo,
                },
              },
            });

            return equipo;
          }),
          obtenerPlantillasControl(),
        ]);
        return mapEquipo(actualizado, plantillas);
      } catch (error) {
        mapearErrorPrisma(error, "Ya existe un equipo con ese nombre.");
      }
    },
  };
}
