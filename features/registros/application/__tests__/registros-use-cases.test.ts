import { describe, expect, it, vi } from "vitest";
import {
  confirmarEvidencia,
  corregirRegistro,
  darVistoBueno,
  firmarRegistro,
  sincronizarTareasDeHoy,
  solicitarUrlSubidaEvidencia,
} from "@/features/registros/application/casos-de-uso";
import type {
  RegistrosRepositorio,
  StorageEvidencias,
} from "@/features/registros/application/puertos";
import {
  crearRelojFijo,
  ErrorDominio,
  type Ctx,
} from "@/shared/kernel";

const ctxOperario: Ctx = {
  empresaId: "emp_demo",
  usuarioId: "usr_op",
  rol: "OPERARIO",
};

const ctxDueno: Ctx = {
  empresaId: "emp_demo",
  usuarioId: "usr_dueno",
  rol: "DUENO",
};

const plantillaTemp = {
  id: "plt_temp",
  codigo: "RM-1020-TEMP",
  nombre: "Control de temperatura",
  descripcion: "Cámaras",
  norma: "RM 1020-2010/MINSA",
  bloqueadaPorNorma: true,
  version: 1,
  categoria: "TEMPERATURAS" as const,
  icono: "thermometer",
  frecuencia: "POR_TURNO" as const,
  horarios: ["08:00", "13:00"],
  fotoObligatoria: true,
  activa: true,
  campos: [
    {
      clave: "temperatura_c",
      etiqueta: "Temperatura medida",
      tipo: "numero" as const,
      requerido: true,
      unidad: "°C",
      min: 0,
      max: 4,
    },
    {
      clave: "puerta_sello_ok",
      etiqueta: "Empaquetadura",
      tipo: "verificacion" as const,
      requerido: true,
      critico: true,
    },
  ],
};

function crearRepoMock(
  overrides: Partial<RegistrosRepositorio> = {},
): RegistrosRepositorio {
  return {
    listarPlantillas: vi.fn().mockResolvedValue([]),
    obtenerPlantilla: vi.fn().mockResolvedValue(plantillaTemp),
    listarPlantillasProgramables: vi.fn().mockResolvedValue([plantillaTemp]),
    listarEquiposProgramables: vi.fn().mockResolvedValue([
      { id: "eq_1", nombre: "Cámara 1", areaId: "area_1", tMin: 0, tMax: 4 },
    ]),
    listarAreasProgramables: vi.fn().mockResolvedValue([
      { id: "area_1", nombre: "Frío" },
    ]),
    obtenerEquipoRango: vi.fn().mockResolvedValue({
      id: "eq_1",
      nombre: "Cámara 1",
      areaId: "area_1",
      areaNombre: "Frío",
      rango: { tMin: 0, tMax: 4 },
    }),
    asegurarTareasDelDia: vi.fn().mockResolvedValue(undefined),
    marcarTareasVencidas: vi.fn().mockResolvedValue(1),
    listarTareasPorFecha: vi.fn().mockResolvedValue([]),
    obtenerTarea: vi.fn().mockResolvedValue(null),
    guardarEvidenciaConfirmada: vi.fn().mockImplementation(async (d) => ({
      id: d.id,
      tipo: d.tipo,
      storagePath: d.storagePath,
      contentType: d.contentType,
      tamanoBytes: d.tamanoBytes,
      sha256: d.sha256,
      tomadaEn: d.tomadaEn.toISOString(),
    })),
    obtenerEvidenciasPorIds: vi.fn().mockResolvedValue([
      {
        id: "ev_1",
        storagePath: "empresas/emp_demo/evidencias/ev_1.jpg",
        sha256: "a".repeat(64),
        tipo: "REGISTRO",
        registroId: null,
      },
    ]),
    crearRegistroFirmado: vi.fn().mockResolvedValue({ registroId: "reg_1" }),
    obtenerRegistroParaCorreccion: vi.fn().mockResolvedValue({
      id: "reg_1",
      estado: "FIRMADO",
      version: 1,
      plantillaId: "plt_temp",
      plantillaCodigo: "RM-1020-TEMP",
      plantillaVersion: 1,
      areaId: "area_1",
      equipoId: "eq_1",
      tareaId: "tar_1",
      titulo: "Cámara 1",
    }),
    crearCorreccionFirmada: vi.fn().mockResolvedValue({ registroId: "reg_2" }),
    obtenerRegistroParaVistoBueno: vi.fn().mockResolvedValue({
      id: "reg_1",
      estado: "FIRMADO",
      codigoVerificacion: "KTC-20261210-ABCDEF",
      accionCorrectivaId: "ac_1",
      hashActual: "b".repeat(64),
    }),
    registrarVistoBueno: vi.fn().mockResolvedValue(undefined),
    listarRegistros: vi.fn().mockResolvedValue([]),
    obtenerDetalleRegistro: vi.fn().mockResolvedValue(null),
    listarGaleriaEvidencias: vi.fn().mockResolvedValue([]),
    obtenerPanelDueno: vi.fn(),
    ...overrides,
  };
}

const storageMock: StorageEvidencias = {
  crearUrlSubida: vi.fn().mockResolvedValue({
    url: "https://r2.test/put",
    expiraEn: new Date("2026-12-10T14:05:00.000Z"),
  }),
  crearUrlLectura: vi.fn().mockResolvedValue("https://r2.test/get"),
};

describe("features/registros/application", () => {
  it("genera tareas del día y marca vencidas al sincronizar Hoy", async () => {
    const repo = crearRepoMock();
    const reloj = crearRelojFijo("2026-12-10T14:00:00.000Z"); // 09:00 Lima

    const res = await sincronizarTareasDeHoy(ctxOperario, { repo, reloj });
    expect(res.fecha).toBe("2026-12-10");
    expect(repo.asegurarTareasDelDia).toHaveBeenCalledOnce();
    expect(repo.marcarTareasVencidas).toHaveBeenCalledWith(
      new Date("2026-12-10T14:00:00.000Z"),
    );
  });

  it("solicita URL firmada con prefijo de empresa y rechaza rutas ajenas al confirmar", async () => {
    const subida = await solicitarUrlSubidaEvidencia(
      ctxOperario,
      { contentType: "image/jpeg", tamanoBytes: 250_000, tipo: "REGISTRO" },
      { storage: storageMock },
    );
    expect(subida.storagePath.startsWith("empresas/emp_demo/evidencias/")).toBe(
      true,
    );

    const repo = crearRepoMock();
    const reloj = crearRelojFijo("2026-12-10T14:00:00.000Z");

    await expect(
      confirmarEvidencia(
        ctxOperario,
        {
          evidenciaId: "ev_x",
          storagePath: "empresas/otra_empresa/evidencias/ev_x.jpg",
          sha256: "a".repeat(64),
          contentType: "image/jpeg",
          tamanoBytes: 1000,
          tipo: "REGISTRO",
        },
        { repo, storage: storageMock, reloj },
      ),
    ).rejects.toMatchObject({ codigo: "NO_AUTORIZADO" });

    const confirmada = await confirmarEvidencia(
      ctxOperario,
      {
        evidenciaId: "ev_1",
        storagePath: "empresas/emp_demo/evidencias/ev_1.jpg",
        sha256: "A".repeat(64),
        contentType: "image/jpeg",
        tamanoBytes: 1000,
        tipo: "REGISTRO",
      },
      { repo, storage: storageMock, reloj },
    );
    expect(confirmada.urlLectura).toBe("https://r2.test/get");
    expect(confirmada.tomadaEn).toBe("2026-12-10T14:00:00.000Z");
  });

  it("firmarRegistro valida PIN, calcula hash canónico con hora del servidor y guarda firma", async () => {
    const repo = crearRepoMock();
    const verificarPin = vi.fn().mockResolvedValue(undefined);
    const reloj = crearRelojFijo("2026-12-10T14:10:00.000Z");

    const res = await firmarRegistro(
      ctxOperario,
      {
        plantillaId: "plt_temp",
        plantillaVersion: 1,
        equipoId: "eq_1",
        valores: { temperatura_c: 2.3, puerta_sello_ok: "si" },
        evidenciasIds: ["ev_1"],
        pin: "1234",
        dispositivo: "iPhone PWA",
      },
      { repo, verificarPin, reloj, generarSufijo: () => "abc123" },
    );

    expect(verificarPin).toHaveBeenCalledWith(ctxOperario, "1234");
    expect(res.codigoVerificacion).toBe("KTC-20261210-ABC123");
    expect(res.version).toBe(1);
    expect(res.hash).toHaveLength(64);
    expect(res.fueraDeRango).toBe(false);
    expect(repo.crearRegistroFirmado).toHaveBeenCalledOnce();
  });

  it("firmarRegistro valida todos los equipos del área en una ronda agrupada (porEquipo) con una sola firma", async () => {
    const repo = crearRepoMock({
      listarEquiposProgramables: vi.fn().mockResolvedValue([
        { id: "eq_1", nombre: "Cámara 1", areaId: "area_1", tipo: "CAMARA_FRIO", tMin: 0, tMax: 4 },
        { id: "eq_2", nombre: "Congeladora", areaId: "area_1", tipo: "CONGELADORA", tMin: -22, tMax: -18 },
      ]),
    });
    const verificarPin = vi.fn().mockResolvedValue(undefined);
    const reloj = crearRelojFijo("2026-12-10T14:10:00.000Z");

    const res = await firmarRegistro(
      ctxOperario,
      {
        plantillaId: "plt_temp",
        plantillaVersion: 1,
        areaId: "area_1",
        valores: {
          porEquipo: {
            eq_1: { temperatura_c: 2.1, puerta_sello_ok: "si" },
            eq_2: { temperatura_c: -19.5, puerta_sello_ok: "si" },
          },
          observacion: "Ronda 08:00 sin novedades",
        },
        evidenciasIds: ["ev_1"],
        pin: "4821",
      },
      { repo, verificarPin, reloj, generarSufijo: () => "rnd001" },
    );

    expect(res.fueraDeRango).toBe(false);
    expect(repo.crearRegistroFirmado).toHaveBeenCalledOnce();
  });

  it("firmarRegistro propaga error de PIN incorrecto sin crear registro", async () => {
    const repo = crearRepoMock();
    const verificarPin = vi
      .fn()
      .mockRejectedValue(new ErrorDominio("PIN_INCORRECTO", "PIN incorrecto"));

    await expect(
      firmarRegistro(
        ctxOperario,
        {
          plantillaId: "plt_temp",
          plantillaVersion: 1,
          equipoId: "eq_1",
          valores: { temperatura_c: 2.3, puerta_sello_ok: "si" },
          evidenciasIds: ["ev_1"],
          pin: "9999",
        },
        { repo, verificarPin, reloj: crearRelojFijo("2026-12-10T14:10:00.000Z") },
      ),
    ).rejects.toMatchObject({ codigo: "PIN_INCORRECTO" });

    expect(repo.crearRegistroFirmado).not.toHaveBeenCalled();
  });

  it("corregirRegistro exige motivo, rechaza versiones ya reemplazadas y crea v2", async () => {
    const repoReemplazado = crearRepoMock({
      obtenerRegistroParaCorreccion: vi.fn().mockResolvedValue({
        id: "reg_1",
        estado: "REEMPLAZADO",
        version: 1,
        plantillaId: "plt_temp",
        plantillaCodigo: "RM-1020-TEMP",
        plantillaVersion: 1,
        areaId: "area_1",
        equipoId: "eq_1",
        tareaId: null,
        titulo: "Cámara 1",
      }),
    });
    const verificarPin = vi.fn().mockResolvedValue(undefined);
    const reloj = crearRelojFijo("2026-12-10T15:00:00.000Z");

    await expect(
      corregirRegistro(
        ctxDueno,
        {
          registroOriginalId: "reg_1",
          motivo: "Se digitó 23 °C por error de decimal en lugar de 2.3 °C",
          valores: { temperatura_c: 2.3, puerta_sello_ok: "si" },
          evidenciasIds: ["ev_1"],
          pin: "1234",
        },
        { repo: repoReemplazado, verificarPin, reloj },
      ),
    ).rejects.toMatchObject({ codigo: "INMUTABLE" });

    const repo = crearRepoMock();
    const v2 = await corregirRegistro(
      ctxDueno,
      {
        registroOriginalId: "reg_1",
        motivo: "Se digitó 23 °C por error de decimal en lugar de 2.3 °C",
        valores: { temperatura_c: 2.3, puerta_sello_ok: "si" },
        evidenciasIds: ["ev_1"],
        pin: "1234",
      },
      { repo, verificarPin, reloj, generarSufijo: () => "def456" },
    );
    expect(v2.version).toBe(2);
    expect(v2.registroId).toBe("reg_2");
  });

  it("darVistoBueno solo permite dueño/supervisor y exige comentario si es OBSERVADO", async () => {
    const repo = crearRepoMock();
    const verificarPin = vi.fn().mockResolvedValue(undefined);
    const reloj = crearRelojFijo("2026-12-10T16:00:00.000Z");

    await expect(
      darVistoBueno(
        ctxOperario,
        { registroId: "reg_1", decision: "APROBADO", pin: "1234" },
        { repo, verificarPin, reloj },
      ),
    ).rejects.toMatchObject({ codigo: "NO_AUTORIZADO" });

    await expect(
      darVistoBueno(
        ctxDueno,
        { registroId: "reg_1", decision: "OBSERVADO", pin: "1234" },
        { repo, verificarPin, reloj },
      ),
    ).rejects.toMatchObject({ codigo: "VALIDACION" });

    const res = await darVistoBueno(
      ctxDueno,
      {
        registroId: "reg_1",
        decision: "APROBADO",
        comentario: "Verificado en cámara",
        pin: "1234",
      },
      { repo, verificarPin, reloj },
    );
    expect(res.estado).toBe("APROBADO");
    expect(repo.registrarVistoBueno).toHaveBeenCalledOnce();
  });
});
