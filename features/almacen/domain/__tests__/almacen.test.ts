import { describe, expect, it, vi } from "vitest";
import {
  resolverAjusteInventario,
  solicitarAjusteInventario,
} from "@/features/almacen/application/casos-de-uso";
import type { AlmacenRepositorio } from "@/features/almacen/application/puertos";
import { evaluarAjusteInventario } from "@/features/almacen/domain/ajuste";
import {
  aPrecioPresentacion,
  calcularCostoPromedioPonderado,
  calcularPrecioUnitario,
  calcularUltimoPrecioYVariacion,
} from "@/features/almacen/domain/costos";
import { planificarConsumoFEFO } from "@/features/almacen/domain/fefo";
import { crearRelojFijo, ErrorDominio, type Ctx } from "@/shared/kernel";

describe("features/almacen/domain", () => {
  it("calcula promedio ponderado exacto (ejemplo de PLAN.md: 10 kg a S/10 + 10 kg a S/9.50 = S/9.75/kg)", () => {
    const pA = calcularPrecioUnitario(100, 10_000); // S/ 10.00/kg -> 0.01/g
    const pB = calcularPrecioUnitario(95, 10_000); // S/ 9.50/kg -> 0.0095/g

    const promedioUnitario = calcularCostoPromedioPonderado([
      { cantidadDisponible: 10_000, precioUnitario: pA, precioPendiente: false },
      { cantidadDisponible: 10_000, precioUnitario: pB, precioPendiente: false },
      { cantidadDisponible: 5_000, precioUnitario: null, precioPendiente: true },
    ]);

    expect(aPrecioPresentacion(promedioUnitario, "g")).toBe(9.75);

    const { ultimoUnitario, variacionPct } = calcularUltimoPrecioYVariacion([
      { precioUnitario: pB, precioPendiente: false },
      { precioUnitario: pA, precioPendiente: false },
    ]);
    expect(aPrecioPresentacion(ultimoUnitario, "g")).toBe(9.5);
    expect(variacionPct).toBe(-5);
  });

  it("consume lotes en orden estricto FEFO (vencimiento ASC, sin vencimiento al final)", () => {
    const plan = planificarConsumoFEFO(
      [
        {
          id: "lote_sin_venc",
          codigoLote: "L-NO-VENC",
          cantidadDisponible: 5_000,
          fechaVencimiento: null,
          precioUnitario: 0.008,
          precioPendiente: false,
          creadoEn: new Date("2026-12-01T00:00:00Z"),
        },
        {
          id: "lote_tarde",
          codigoLote: "L-FEB",
          cantidadDisponible: 4_000,
          fechaVencimiento: new Date("2027-02-01T00:00:00Z"),
          precioUnitario: 0.012,
          precioPendiente: false,
          creadoEn: new Date("2026-12-02T00:00:00Z"),
        },
        {
          id: "lote_pronto",
          codigoLote: "L-ENE",
          cantidadDisponible: 3_000,
          fechaVencimiento: new Date("2027-01-10T00:00:00Z"),
          precioUnitario: 0.01,
          precioPendiente: false,
          creadoEn: new Date("2026-12-05T00:00:00Z"),
        },
      ],
      5_000,
      "Harina",
    );

    expect(plan.consumos).toHaveLength(2);
    expect(plan.consumos[0]).toMatchObject({
      loteId: "lote_pronto",
      cantidadConsumida: 3_000,
      costoSubtotal: 30,
    });
    expect(plan.consumos[1]).toMatchObject({
      loteId: "lote_tarde",
      cantidadConsumida: 2_000,
      costoSubtotal: 24,
    });
    expect(plan.costoRealTotal).toBe(54);
    expect(plan.tienePrecioPendiente).toBe(false);
  });

  it("lanza STOCK_INSUFICIENTE cuando no alcanza la suma de lotes", () => {
    expect(() =>
      planificarConsumoFEFO(
        [
          {
            id: "l1",
            codigoLote: "L1",
            cantidadDisponible: 1000,
            fechaVencimiento: null,
            precioUnitario: 0.01,
            precioPendiente: false,
            creadoEn: new Date("2026-12-01T00:00:00Z"),
          },
        ],
        1500,
        "Mantequilla",
      ),
    ).toThrowError(ErrorDominio);
  });

  it("exige visto bueno del dueño si el ajuste excede el 5 %", () => {
    const menor = evaluarAjusteInventario(10_000, 9_600); // 4 %
    expect(menor.porcentajeDiferencia).toBe(4);
    expect(menor.requiereVistoBueno).toBe(false);

    const mayor = evaluarAjusteInventario(10_000, 9_400); // 6 %
    expect(mayor.porcentajeDiferencia).toBe(6);
    expect(mayor.requiereVistoBueno).toBe(true);
  });

  it("solicitarAjusteInventario deja PENDIENTE >5% para supervisor y aplica directo si es dueño", async () => {
    const ctxSup: Ctx = { empresaId: "emp_1", usuarioId: "u_sup", rol: "SUPERVISOR" };
    const ctxDueno: Ctx = { empresaId: "emp_1", usuarioId: "u_due", rol: "DUENO" };
    const reloj = crearRelojFijo("2026-12-10T12:00:00Z");

    const repo = {
      obtenerInsumoBase: vi.fn().mockResolvedValue({
        id: "ins_1",
        nombre: "Harina",
        unidad: "g",
        activo: true,
      }),
      listarLotesDisponiblesInsumo: vi.fn().mockResolvedValue([
        {
          id: "l1",
          codigoLote: "L1",
          cantidadDisponible: 10_000,
          fechaVencimiento: null,
          precioUnitario: 0.01,
          precioPendiente: false,
          creadoEn: new Date("2026-12-01T00:00:00Z"),
        },
      ]),
      crearAjuste: vi.fn().mockImplementation(async (d) => ({
        id: "aj_1",
        estado: d.aplicarInmediatamente ? "APROBADO" : "PENDIENTE",
        requiereVistoBueno: d.requiereVistoBueno,
      })),
      obtenerAjuste: vi.fn().mockResolvedValue({
        id: "aj_1",
        estado: "PENDIENTE",
      }),
      resolverAjuste: vi.fn().mockResolvedValue({
        id: "aj_1",
        estado: "APROBADO",
      }),
    } as unknown as AlmacenRepositorio;

    const resSup = await solicitarAjusteInventario(
      ctxSup,
      { insumoId: "ins_1", stockFisicoContado: 9_000, motivo: "Merma por rotura de saco" },
      { repo, reloj },
    );
    expect(resSup.estado).toBe("PENDIENTE");

    const resDueno = await solicitarAjusteInventario(
      ctxDueno,
      { insumoId: "ins_1", stockFisicoContado: 9_000, motivo: "Conteo físico semanal" },
      { repo, reloj },
    );
    expect(resDueno.estado).toBe("APROBADO");

    await expect(
      resolverAjusteInventario(
        ctxSup,
        { ajusteId: "aj_1", decision: "APROBADO" },
        { repo, reloj },
      ),
    ).rejects.toMatchObject({ codigo: "NO_AUTORIZADO" });
  });
});
