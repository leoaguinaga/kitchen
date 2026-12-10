import { describe, expect, it, vi } from "vitest";
import {
  actualizarEquipo,
  cambiarEstadoPersona,
  cambiarPin,
  completarPrimerIngreso,
  crearEquipo,
  crearPersona,
  restablecerAcceso,
  verificarPinUsuario,
} from "@/features/equipo/application/casos-de-uso";
import type {
  EquipoRepositorio,
  EstadoPinUsuario,
  PasswordHasher,
  PinHasher,
} from "@/features/equipo/application/puertos";
import { pinHasherScrypt } from "@/features/equipo/infrastructure/pin-hasher";
import {
  crearRelojFijo,
  ErrorDominio,
  esErrorDominio,
  type Ctx,
} from "@/shared/kernel";

const fakePasswordHasher: PasswordHasher = {
  hash: async (p) => `pwd:${p}`,
  verificar: async (p, h) => h === `pwd:${p}`,
};

const fakePinHasher: PinHasher = {
  hash: async (p) => `pin:${p}`,
  verificar: async (p, h) => h === `pin:${p}`,
};

function crearRepoMock(overrides: Partial<EquipoRepositorio> = {}): EquipoRepositorio {
  return {
    obtenerPerfil: vi.fn(),
    listarPersonas: vi.fn(),
    obtenerPersona: vi.fn(),
    contarDuenosActivos: vi.fn().mockResolvedValue(1),
    crearPersonaConCuenta: vi.fn().mockImplementation(async (datos) => ({
      id: "usr_nuevo",
      nombre: datos.nombre,
      dni: datos.dni,
      email: datos.email,
      rol: datos.rol,
      activo: true,
      tienePin: false,
      primerIngresoPendiente: true,
      consentimientoDatosEn: null,
      pinBloqueadoHasta: null,
      ultimoIngresoEn: null,
      creadoEn: "2026-12-10T10:00:00.000Z",
    })),
    actualizarPersona: vi.fn(),
    cambiarEstadoPersona: vi.fn().mockImplementation(async ({ personaId, activo }) => ({
      personaId,
      activo,
    })),
    restablecerAccesoPersona: vi
      .fn()
      .mockImplementation(async ({ personaId }) => ({
        personaId,
        sesionesRevocadas: 2,
      })),
    completarPrimerIngreso: vi.fn().mockResolvedValue(undefined),
    obtenerEstadoPrimerIngreso: vi.fn().mockResolvedValue({
      usuarioId: "usr_op",
      activo: true,
      cambioContrasenaPendiente: true,
      tienePin: false,
      tieneConsentimiento: false,
    }),
    obtenerEstadoPin: vi.fn().mockResolvedValue({
      usuarioId: "usr_op",
      activo: true,
      pinFirmaHash: null,
      pinIntentosFallidos: 0,
      pinBloqueadoHasta: null,
    }),
    registrarFalloPin: vi.fn().mockResolvedValue(undefined),
    limpiarFallosPin: vi.fn().mockResolvedValue(undefined),
    actualizarPinHash: vi.fn().mockResolvedValue(undefined),
    listarAreas: vi.fn(),
    obtenerArea: vi.fn(),
    crearArea: vi.fn(),
    actualizarArea: vi.fn(),
    listarEquipos: vi.fn(),
    obtenerEquipo: vi.fn(),
    crearEquipo: vi.fn(),
    actualizarEquipo: vi.fn(),
    ...overrides,
  };
}

const ctxDueno: Ctx = { empresaId: "emp_1", usuarioId: "usr_dueno", rol: "DUENO" };
const ctxSup: Ctx = { empresaId: "emp_1", usuarioId: "usr_sup", rol: "SUPERVISOR" };
const ctxOp: Ctx = { empresaId: "emp_1", usuarioId: "usr_op", rol: "OPERARIO" };

describe("features/equipo/application", () => {
  it("genera correo interno cuando el operario se crea solo con DNI", async () => {
    const repo = crearRepoMock();
    const persona = await crearPersona(
      ctxSup,
      {
        nombre: "Rosa Huamán",
        dni: "40000004",
        rol: "OPERARIO",
        contrasenaTemporal: "Temp2026!",
      },
      { repo, passwordHasher: fakePasswordHasher },
    );

    expect(persona.email).toBe("40000004@personal.emp1.kitchen.local");
    expect(persona.primerIngresoPendiente).toBe(true);
  });

  it("impide que un supervisor cree cuentas de dueño o supervisor", async () => {
    const repo = crearRepoMock();
    await expect(
      crearPersona(
        ctxSup,
        {
          nombre: "Otro Sup",
          dni: "50000005",
          rol: "SUPERVISOR",
          contrasenaTemporal: "Temp2026!",
        },
        { repo, passwordHasher: fakePasswordHasher },
      ),
    ).rejects.toMatchObject({ codigo: "NO_AUTORIZADO" });
  });

  it("impide desactivar al último dueño activo o a uno mismo", async () => {
    const repo = crearRepoMock({
      obtenerPersona: vi.fn().mockResolvedValue({
        id: "usr_otro_dueno",
        nombre: "Dueño",
        dni: "10000001",
        email: "d@demo.pe",
        rol: "DUENO",
        activo: true,
        tienePin: true,
        primerIngresoPendiente: false,
        consentimientoDatosEn: null,
        pinBloqueadoHasta: null,
        ultimoIngresoEn: null,
        creadoEn: "2026-12-01T00:00:00.000Z",
      }),
      contarDuenosActivos: vi.fn().mockResolvedValue(1),
    });

    await expect(
      cambiarEstadoPersona(ctxDueno, { personaId: "usr_dueno", activo: false }, { repo }),
    ).rejects.toMatchObject({ codigo: "REGLA_NEGOCIO" });

    await expect(
      cambiarEstadoPersona(ctxDueno, { personaId: "usr_otro_dueno", activo: false }, { repo }),
    ).rejects.toMatchObject({ codigo: "REGLA_NEGOCIO" });

    const repoOperario = crearRepoMock({
      obtenerPersona: vi.fn().mockResolvedValue({
        id: "usr_op",
        nombre: "Mateo",
        dni: "30000003",
        email: "op@demo.pe",
        rol: "OPERARIO",
        activo: true,
        tienePin: true,
        primerIngresoPendiente: false,
        consentimientoDatosEn: null,
        pinBloqueadoHasta: null,
        ultimoIngresoEn: "2026-12-10T08:00:00.000Z",
        creadoEn: "2026-12-01T00:00:00.000Z",
      }),
    });

    await cambiarEstadoPersona(
      ctxDueno,
      { personaId: "usr_op", activo: false },
      { repo: repoOperario },
    );
    expect(repoOperario.cambiarEstadoPersona).toHaveBeenCalledWith({
      actorUsuarioId: "usr_dueno",
      personaId: "usr_op",
      activo: false,
    });
  });

  it("completa primer ingreso hasheando contraseña y PIN y registrando consentimiento", async () => {
    const repo = crearRepoMock();
    const reloj = crearRelojFijo("2026-12-10T14:00:00.000Z");

    const res = await completarPrimerIngreso(
      ctxOp,
      {
        nuevaContrasena: "MiClaveSegura2026!",
        pin: "4821",
        aceptaDatosPersonales: true,
      },
      {
        repo,
        passwordHasher: fakePasswordHasher,
        pinHasher: fakePinHasher,
        reloj,
      },
    );

    expect(res.completadoEn).toBe("2026-12-10T14:00:00.000Z");
    expect(repo.completarPrimerIngreso).toHaveBeenCalledWith({
      usuarioId: "usr_op",
      passwordHash: "pwd:MiClaveSegura2026!",
      pinHash: "pin:4821",
      consentimientoEn: new Date("2026-12-10T14:00:00.000Z"),
    });
  });

  it("pide solo lo pendiente en completarPrimerIngreso (solo contraseña, solo PIN, o todo)", async () => {
    const reloj = crearRelojFijo("2026-12-10T14:00:00.000Z");

    // 1. Usuario nuevo (todo pendiente) -> exige contraseña, PIN y consentimiento
    const repoNuevo = crearRepoMock();
    await expect(
      completarPrimerIngreso(
        ctxOp,
        { nuevaContrasena: "MiClaveSegura2026!", aceptaDatosPersonales: true },
        { repo: repoNuevo, passwordHasher: fakePasswordHasher, pinHasher: fakePinHasher, reloj },
      ),
    ).rejects.toMatchObject({ codigo: "VALIDACION" });

    await expect(
      completarPrimerIngreso(
        ctxOp,
        { pin: "4821", aceptaDatosPersonales: true },
        { repo: repoNuevo, passwordHasher: fakePasswordHasher, pinHasher: fakePinHasher, reloj },
      ),
    ).rejects.toMatchObject({ codigo: "VALIDACION" });

    await expect(
      completarPrimerIngreso(
        ctxOp,
        { nuevaContrasena: "MiClaveSegura2026!", pin: "4821" },
        { repo: repoNuevo, passwordHasher: fakePasswordHasher, pinHasher: fakePinHasher, reloj },
      ),
    ).rejects.toMatchObject({ codigo: "VALIDACION" });

    // 2. Solo restableció contraseña -> ya tiene PIN y consentimiento
    const repoSoloClave = crearRepoMock({
      obtenerEstadoPrimerIngreso: vi.fn().mockResolvedValue({
        usuarioId: "usr_op",
        activo: true,
        cambioContrasenaPendiente: true,
        tienePin: true,
        tieneConsentimiento: true,
      }),
    });
    const resClave = await completarPrimerIngreso(
      ctxOp,
      { nuevaContrasena: "OtraClaveSegura2026!" },
      { repo: repoSoloClave, passwordHasher: fakePasswordHasher, pinHasher: fakePinHasher, reloj },
    );
    expect(resClave.completadoEn).toBe("2026-12-10T14:00:00.000Z");
    expect(repoSoloClave.completarPrimerIngreso).toHaveBeenCalledWith({
      usuarioId: "usr_op",
      passwordHash: "pwd:OtraClaveSegura2026!",
      pinHash: undefined,
      consentimientoEn: undefined,
    });

    // 3. Solo reinició PIN -> ya tiene contraseña y consentimiento
    const repoSoloPin = crearRepoMock({
      obtenerEstadoPrimerIngreso: vi.fn().mockResolvedValue({
        usuarioId: "usr_op",
        activo: true,
        cambioContrasenaPendiente: false,
        tienePin: false,
        tieneConsentimiento: true,
      }),
    });
    const resPin = await completarPrimerIngreso(
      ctxOp,
      { pin: "5927" },
      { repo: repoSoloPin, passwordHasher: fakePasswordHasher, pinHasher: fakePinHasher, reloj },
    );
    expect(resPin.completadoEn).toBe("2026-12-10T14:00:00.000Z");
    expect(repoSoloPin.completarPrimerIngreso).toHaveBeenCalledWith({
      usuarioId: "usr_op",
      passwordHash: undefined,
      pinHash: "pin:5927",
      consentimientoEn: undefined,
    });
  });

  it("rechaza PIN débiles (1111, 1234, 4321) en primer ingreso y en cambiarPin", async () => {
    const reloj = crearRelojFijo("2026-12-10T14:00:00.000Z");
    const repo = crearRepoMock({
      obtenerEstadoPin: vi.fn().mockResolvedValue({
        usuarioId: "usr_op",
        activo: true,
        pinFirmaHash: "pin:4821",
        pinIntentosFallidos: 0,
        pinBloqueadoHasta: null,
      }),
    });

    for (const pinDebil of ["1111", "1234", "4321"]) {
      await expect(
        completarPrimerIngreso(
          ctxOp,
          {
            nuevaContrasena: "MiClaveSegura2026!",
            pin: pinDebil,
            aceptaDatosPersonales: true,
          },
          {
            repo,
            passwordHasher: fakePasswordHasher,
            pinHasher: fakePinHasher,
            reloj,
          },
        ),
      ).rejects.toMatchObject({ codigo: "VALIDACION" });

      await expect(
        cambiarPin(
          ctxOp,
          { pinActual: "4821", nuevoPin: pinDebil },
          { repo, pinHasher: fakePinHasher, reloj },
        ),
      ).rejects.toMatchObject({ codigo: "VALIDACION" });
    }
  });

  it("verifica PIN, cuenta intentos fallidos, bloquea al 5to intento y limpia al acertar", async () => {
    const estado: EstadoPinUsuario = {
      usuarioId: "usr_op",
      activo: true,
      pinFirmaHash: "pin:1234",
      pinIntentosFallidos: 4,
      pinBloqueadoHasta: null,
    };
    const repo = crearRepoMock({
      obtenerEstadoPin: vi.fn().mockResolvedValue(estado),
    });
    const reloj = crearRelojFijo("2026-12-10T15:00:00.000Z");

    // 5to fallo -> bloquea por 15 minutos
    try {
      await verificarPinUsuario(ctxOp, "9999", {
        repo,
        pinHasher: fakePinHasher,
        reloj,
      });
      expect.unreachable();
    } catch (error) {
      expect(esErrorDominio(error)).toBe(true);
      if (esErrorDominio(error)) {
        expect(error.codigo).toBe("PIN_BLOQUEADO");
      }
    }
    expect(repo.registrarFalloPin).toHaveBeenCalledWith(
      "usr_op",
      5,
      new Date("2026-12-10T15:15:00.000Z"),
    );

    // Con PIN correcto y fallos previos -> limpia contador
    const repoConFallos = crearRepoMock({
      obtenerEstadoPin: vi.fn().mockResolvedValue({
        ...estado,
        pinIntentosFallidos: 2,
      }),
    });
    await verificarPinUsuario(ctxOp, "1234", {
      repo: repoConFallos,
      pinHasher: fakePinHasher,
      reloj,
    });
    expect(repoConFallos.limpiarFallosPin).toHaveBeenCalledWith("usr_op");
  });

  it("restablecerAcceso exige al menos una acción y marca primer ingreso al cambiar contraseña", async () => {
    const repo = crearRepoMock({
      obtenerPersona: vi.fn().mockResolvedValue({
        id: "usr_op",
        nombre: "Mateo",
        dni: "30000003",
        email: "op@demo.pe",
        rol: "OPERARIO",
        activo: true,
        tienePin: true,
        primerIngresoPendiente: false,
        consentimientoDatosEn: null,
        pinBloqueadoHasta: null,
        ultimoIngresoEn: null,
        creadoEn: "2026-12-01T00:00:00.000Z",
      }),
    });

    await expect(
      restablecerAcceso(
        ctxDueno,
        { personaId: "usr_op" },
        { repo, passwordHasher: fakePasswordHasher },
      ),
    ).rejects.toThrowError(ErrorDominio);

    const res = await restablecerAcceso(
      ctxSup,
      {
        personaId: "usr_op",
        nuevaContrasenaTemporal: "NuevaClave2026!",
        desbloquearPin: true,
      },
      { repo, passwordHasher: fakePasswordHasher },
    );

    expect(res.sesionesRevocadas).toBe(2);
    expect(repo.restablecerAccesoPersona).toHaveBeenCalledWith({
      actorUsuarioId: "usr_sup",
      personaId: "usr_op",
      passwordHash: "pwd:NuevaClave2026!",
      reiniciarPin: false,
      desbloquearPin: true,
      marcarPrimerIngreso: true,
    });
  });

  it("valida área existente y rango de temperatura al crear o actualizar equipo", async () => {
    const repo = crearRepoMock({
      obtenerArea: vi.fn().mockResolvedValue(null),
      obtenerEquipo: vi.fn().mockResolvedValue({
        id: "eq_1",
        nombre: "Cámara 1",
        codigo: "CF-01",
        tipo: "CAMARA_FRIO",
        areaId: "area_1",
        areaNombre: "Frío",
        tMin: 0,
        tMax: 4,
        unidad: "C",
        horarios: ["08:00", "13:00", "18:00"],
        plantillaCodigo: "RM-1020-TEMP",
        plantillaNombre: "Control de temperatura de cámaras",
        activo: true,
      }),
    });

    await expect(
      crearEquipo(
        ctxDueno,
        {
          nombre: "Cámara 1",
          tipo: "CAMARA_FRIO",
          areaId: "area_inexistente",
          tMin: 0,
          tMax: 4,
        },
        { repo },
      ),
    ).rejects.toMatchObject({ codigo: "NO_ENCONTRADO" });

    await expect(
      actualizarEquipo(
        ctxDueno,
        {
          equipoId: "eq_1",
          nombre: "Cámara 1",
          tipo: "CAMARA_FRIO",
          areaId: "area_1",
          tMin: 10,
          tMax: 4,
        },
        { repo },
      ),
    ).rejects.toMatchObject({ codigo: "VALIDACION" });
  });

  it("pinHasherScrypt hashea con salt aleatorio y verifica correctamente", async () => {
    const h1 = await pinHasherScrypt.hash("4821");
    const h2 = await pinHasherScrypt.hash("4821");
    expect(h1).not.toBe(h2);
    expect(await pinHasherScrypt.verificar("4821", h1)).toBe(true);
    expect(await pinHasherScrypt.verificar("0000", h1)).toBe(false);
  });
});
