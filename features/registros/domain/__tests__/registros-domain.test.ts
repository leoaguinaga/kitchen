import { describe, expect, it } from "vitest";
import {
  calcularHashRegistro,
  generarCodigoVerificacion,
  serializarCanonico,
} from "@/features/registros/domain/canonico";
import {
  evaluarValoresRegistro,
  validarRequisitosFirma,
} from "@/features/registros/domain/evaluacion";
import {
  calcularEstadoTarea,
  construirTareasDelDia,
  construirVencimientoLima,
  fechaLimaISO,
} from "@/features/registros/domain/tareas";
import {
  construirClaveEvidencia,
  MAX_BYTES_EVIDENCIA,
  perteneceAEmpresaEnStorage,
  validarArchivoEvidencia,
} from "@/shared/storage/claves";
import { ErrorDominio } from "@/shared/kernel";

describe("features/registros/domain", () => {
  describe("serialización canónica y hash SHA-256", () => {
    it("genera el mismo hash independientemente del orden de las claves", () => {
      const base = {
        empresaId: "emp_demo",
        plantillaCodigo: "RM-1020-TEMP",
        plantillaVersion: 1,
        version: 1,
        reemplazaAId: null,
        motivoCorreccion: null,
        areaId: "area_1",
        equipoId: "eq_1",
        fueraDeRango: false,
        evidenciasSha256: ["bbb", "aaa"],
        accionCorrectiva: null,
        usuarioId: "usr_1",
        firmadoEn: "2026-12-10T13:05:00.000Z",
      };

      const h1 = calcularHashRegistro({
        ...base,
        valores: { b: 2, a: 1, nested: { z: true, x: "ok" } },
      });
      const h2 = calcularHashRegistro({
        ...base,
        evidenciasSha256: ["aaa", "bbb"],
        valores: { nested: { x: "ok", z: true }, a: 1, b: 2 },
      });

      expect(h1).toHaveLength(64);
      expect(h1).toBe(h2);
      expect(serializarCanonico({ b: 1, a: 2 })).toBe('{"a":2,"b":1}');
    });

    it("cambia el hash si cambia cualquier dato firmado", () => {
      const base = {
        empresaId: "emp_demo",
        plantillaCodigo: "RM-1020-TEMP",
        plantillaVersion: 1,
        version: 1,
        reemplazaAId: null,
        motivoCorreccion: null,
        areaId: null,
        equipoId: "eq_1",
        valores: { temperatura_c: 2.5 },
        fueraDeRango: false,
        evidenciasSha256: [],
        accionCorrectiva: null,
        usuarioId: "usr_1",
        firmadoEn: "2026-12-10T13:05:00.000Z",
      };

      const h1 = calcularHashRegistro(base);
      const h2 = calcularHashRegistro({
        ...base,
        valores: { temperatura_c: 2.6 },
      });
      expect(h1).not.toBe(h2);
    });

    it("genera código de verificación legible", () => {
      const codigo = generarCodigoVerificacion(
        new Date("2026-12-10T13:05:00.000Z"),
        "a1b2c3ff",
      );
      expect(codigo).toBe("KTC-20261210-A1B2C3");
    });
  });

  describe("evaluación fuera de rango y acción correctiva", () => {
    const camposTemp = [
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
    ];

    it("usa el rango del equipo cuando está disponible y detecta fuera de rango", () => {
      const ok = evaluarValoresRegistro({
        campos: camposTemp,
        valores: { temperatura_c: -19.5, puerta_sello_ok: "si" },
        rangoEquipo: { tMin: -22, tMax: -18 },
      });
      expect(ok.fueraDeRango).toBe(false);

      const fuera = evaluarValoresRegistro({
        campos: camposTemp,
        valores: { temperatura_c: -12, puerta_sello_ok: "si" },
        rangoEquipo: { tMin: -22, tMax: -18 },
      });
      expect(fuera.fueraDeRango).toBe(true);
      expect(fuera.motivos).toHaveLength(1);
    });

    it("exige foto obligatoria y acción correctiva si está fuera de rango", () => {
      expect(() =>
        validarRequisitosFirma({
          campos: camposTemp,
          fotoObligatoria: true,
          valores: { temperatura_c: 2.5, puerta_sello_ok: "si" },
          evidenciasIds: [],
        }),
      ).toThrowError(ErrorDominio);

      expect(() =>
        validarRequisitosFirma({
          campos: camposTemp,
          fotoObligatoria: true,
          valores: { temperatura_c: 8.1, puerta_sello_ok: "si" },
          evidenciasIds: ["ev_1"],
          accionCorrectiva: null,
        }),
      ).toThrowError(ErrorDominio);

      const res = validarRequisitosFirma({
        campos: camposTemp,
        fotoObligatoria: true,
        valores: { temperatura_c: 8.1, puerta_sello_ok: "si" },
        evidenciasIds: ["ev_1"],
        accionCorrectiva: {
          descripcion: "Se reguló el termostato y se revisó a los 15 min.",
          evidenciasIds: ["ev_2"],
        },
      });
      expect(res.fueraDeRango).toBe(true);
    });

    it("evalúa rondas agrupadas (equipos_temperatura) contra el rango individual de cada equipo", () => {
      const camposRonda = [
        {
          clave: "mediciones",
          etiqueta: "Temperatura por equipo",
          tipo: "equipos_temperatura" as const,
          requerido: true,
          unidad: "°C",
        },
        {
          clave: "puerta_sello_ok",
          etiqueta: "Empaquetaduras",
          tipo: "verificacion" as const,
          requerido: true,
          critico: true,
        },
      ];
      const equiposRango = [
        { id: "eq_1", nombre: "Cámara 1", tMin: 0, tMax: 4 },
        { id: "eq_2", nombre: "Congeladora", tMin: -22, tMax: -18 },
      ];

      // Falta un equipo -> error de validación
      expect(() =>
        evaluarValoresRegistro({
          campos: camposRonda,
          valores: { mediciones: { eq_1: 2.5 }, puerta_sello_ok: "si" },
          equiposRango,
        }),
      ).toThrowError(ErrorDominio);

      // Todos en rango (admite número directo u objeto { temperatura_c })
      const ok = evaluarValoresRegistro({
        campos: camposRonda,
        valores: {
          mediciones: { eq_1: 2.5, eq_2: { temperatura_c: -19.5 } },
          puerta_sello_ok: "si",
        },
        equiposRango,
      });
      expect(ok.fueraDeRango).toBe(false);

      // Un equipo fuera de rango -> fueraDeRango=true con motivo claro
      const fuera = evaluarValoresRegistro({
        campos: camposRonda,
        valores: {
          mediciones: { eq_1: 2.5, eq_2: -10 },
          puerta_sello_ok: "si",
        },
        equiposRango,
      });
      expect(fuera.fueraDeRango).toBe(true);
      expect(fuera.motivos[0]).toContain("Congeladora");

      // Formato porEquipo (E1-12): { porEquipo: { [id]: { temperatura_c, puerta_sello_ok } }, observacion? }
      // Incluye campo general ("observacion") para asegurar que no haya recursión infinita con porEquipo.
      const camposTempConObs = [
        ...camposTemp,
        {
          clave: "observacion",
          etiqueta: "Observación",
          tipo: "texto" as const,
          requerido: false,
        },
      ];
      const okPorEquipo = evaluarValoresRegistro({
        campos: camposTempConObs,
        valores: {
          porEquipo: {
            eq_1: { temperatura_c: 2.4, puerta_sello_ok: "si" },
            eq_2: { temperatura_c: -20, puerta_sello_ok: "si" },
          },
          observacion: "Todo conforme",
        },
        equiposRango,
      });
      expect(okPorEquipo.fueraDeRango).toBe(false);

      const fueraPorEquipo = evaluarValoresRegistro({
        campos: camposTempConObs,
        valores: {
          porEquipo: {
            eq_1: { temperatura_c: 2.4, puerta_sello_ok: "si" },
            eq_2: { temperatura_c: -11, puerta_sello_ok: "no" },
          },
        },
        equiposRango,
      });
      expect(fueraPorEquipo.fueraDeRango).toBe(true);
      expect(fueraPorEquipo.motivos).toHaveLength(2);
      expect(fueraPorEquipo.motivos[0]).toContain("Congeladora");
    });
  });

  describe("programación de tareas (hora Perú UTC-5)", () => {
    it("convierte fechas a zona horaria de Lima y calcula vencimientos", () => {
      // 2026-12-11T02:00:00Z => 2026-12-10 21:00 en Lima
      expect(fechaLimaISO(new Date("2026-12-11T02:00:00.000Z"))).toBe(
        "2026-12-10",
      );

      // 08:00 Lima + 30 min = 08:30 Lima = 13:30 UTC
      const vence = construirVencimientoLima("2026-12-10", "08:00", 30);
      expect(vence.toISOString()).toBe("2026-12-10T13:30:00.000Z");

      expect(
        calcularEstadoTarea(
          "PENDIENTE",
          vence,
          new Date("2026-12-10T13:29:59.000Z"),
        ),
      ).toBe("PENDIENTE");
      expect(
        calcularEstadoTarea(
          "PENDIENTE",
          vence,
          new Date("2026-12-10T13:30:01.000Z"),
        ),
      ).toBe("VENCIDA");
      expect(
        calcularEstadoTarea("HECHA", vence, new Date("2026-12-10T18:00:00.000Z")),
      ).toBe("HECHA");
    });

    it("genera tareas de temperatura agrupadas por ronda y área, por área en limpieza y omite A_DEMANDA", () => {
      const tareas = construirTareasDelDia({
        fecha: "2026-12-10",
        plantillas: [
          {
            id: "p_temp",
            nombre: "Temp",
            categoria: "TEMPERATURAS",
            frecuencia: "POR_TURNO",
            horarios: ["08:00", "13:00"],
          },
          {
            id: "p_poes",
            nombre: "Limpieza",
            categoria: "LIMPIEZA",
            frecuencia: "DIARIA",
            horarios: ["19:00"],
          },
          {
            id: "p_rec",
            nombre: "Recepción",
            categoria: "RECEPCION",
            frecuencia: "A_DEMANDA",
            horarios: [],
          },
        ],
        equipos: [
          { id: "eq_1", nombre: "Cámara 1", areaId: "a_1", tipo: "CAMARA_FRIO", tMin: 0, tMax: 4 },
          { id: "eq_2", nombre: "Congeladora", areaId: "a_1", tipo: "CONGELADORA", tMin: -22, tMax: -18 },
          { id: "eq_3", nombre: "Horno rotativo", areaId: "a_2", tipo: "HORNO", tMin: 150, tMax: 220 },
        ],
        areas: [
          { id: "a_1", nombre: "Frío" },
          { id: "a_2", nombre: "Horneado" },
        ],
      });

      // Temperaturas: 2 horarios * 1 área con equipos de frío (a_2 solo tiene HORNO) = 2
      // Limpieza: 1 horario * 2 áreas = 2
      // Total = 4
      expect(tareas).toHaveLength(4);
      const tareasTemp = tareas.filter((t) => t.plantillaId === "p_temp");
      expect(tareasTemp).toHaveLength(2);
      expect(tareasTemp[0]?.equipoId).toBeNull();
      expect(tareasTemp[0]?.areaId).toBe("a_1");
      expect(tareasTemp[0]?.titulo).toBe("Temperatura · Frío");
      expect(tareasTemp[0]?.subtitulo).toBe("Turno 08:00 · 2 equipos");
      expect(new Set(tareas.map((t) => t.claveProgramacion)).size).toBe(4);
    });
  });

  describe("claves y validación de evidencias R2", () => {
    it("genera claves aisladas por empresa y bloquea traversal", () => {
      expect(validarArchivoEvidencia("image/jpeg", 1024)).toBe("image/jpeg");
      expect(() => validarArchivoEvidencia("application/pdf", 1024)).toThrowError(
        ErrorDominio,
      );
      expect(() =>
        validarArchivoEvidencia("image/jpeg", MAX_BYTES_EVIDENCIA + 1),
      ).toThrowError(ErrorDominio);

      const key = construirClaveEvidencia("emp_demo", "ev_123", "image/webp");
      expect(key).toBe("empresas/emp_demo/evidencias/ev_123.webp");
      expect(perteneceAEmpresaEnStorage(key, "emp_demo", "evidencias")).toBe(
        true,
      );
      expect(perteneceAEmpresaEnStorage(key, "emp_otra", "evidencias")).toBe(
        false,
      );
      expect(
        perteneceAEmpresaEnStorage(
          "empresas/emp_demo/evidencias/../secret.jpg",
          "emp_demo",
          "evidencias",
        ),
      ).toBe(false);
    });
  });
});
