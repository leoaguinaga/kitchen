import { describe, expect, it, vi } from "vitest";
import {
  confirmarProduccion,
  listarRecetasConCostos,
} from "@/features/recetas/application/casos-de-uso";
import type {
  PuertoAlmacenParaRecetas,
  RecetasRepositorio,
} from "@/features/recetas/application/puertos";
import {
  calcularPlanProduccion,
  calcularVariacionCostoPct,
  construirDetalleRecetaConCostos,
  type InsumoStockCosto,
  type RecetaBase,
} from "@/features/recetas/domain/costeo";
import { crearRelojFijo, type Ctx } from "@/shared/kernel";

const recetaTorta: RecetaBase = {
  id: "rec_torta",
  nombre: "Torta de chocolate 20 cm",
  codigo: "REC-001",
  descripcion: "Torta húmeda clásica",
  rendimientoUnidades: 1,
  unidadRendimiento: "torta",
  mermaPct: 0,
  precioVenta: 45,
  activa: true,
  ingredientes: [
    { id: "ri_1", insumoId: "ins_harina", cantidad: 400 },
    { id: "ri_2", insumoId: "ins_mantequilla", cantidad: 200 },
  ],
};

const mapaInsumos = new Map<string, InsumoStockCosto>([
  [
    "ins_harina",
    {
      id: "ins_harina",
      nombre: "Harina pastelera",
      unidad: "g",
      stockActual: 20_000,
      costoPromedioUnitario: 0.00975, // S/ 9.75/kg
      lotesPrecioPendiente: 0,
    },
  ],
  [
    "ins_mantequilla",
    {
      id: "ins_mantequilla",
      nombre: "Mantequilla sin sal",
      unidad: "g",
      stockActual: 1_000,
      costoPromedioUnitario: 0.032, // S/ 32.00/kg
      lotesPrecioPendiente: 0,
    },
  ],
]);

describe("features/recetas/domain & application", () => {
  it("calcula costo teórico y margen para el dueño, pero oculta todos los costos al operario", () => {
    const vistaDueno = construirDetalleRecetaConCostos(
      recetaTorta,
      mapaInsumos,
      "DUENO",
    );
    // 400 * 0.00975 = 3.90 + 200 * 0.032 = 6.40 => 10.30
    expect(vistaDueno.costoTeoricoLote).toBe(10.3);
    expect(vistaDueno.costoTeoricoUnidad).toBe(10.3);
    expect(vistaDueno.precioVenta).toBe(45);
    expect(vistaDueno.margenPct).toBe(77.1);

    const vistaOperario = construirDetalleRecetaConCostos(
      recetaTorta,
      mapaInsumos,
      "OPERARIO",
    );
    expect(vistaOperario.costoTeoricoLote).toBeNull();
    expect(vistaOperario.costoTeoricoUnidad).toBeNull();
    expect(vistaOperario.precioVenta).toBeNull();
    expect(vistaOperario.margenPct).toBeNull();
    expect(vistaOperario.ingredientes[0].costoUnitario).toBeNull();
    expect(vistaOperario.ingredientes[0].costoSubtotal).toBeNull();
    // Cantidades y stock siguen visibles para producir
    expect(vistaOperario.ingredientes[0].cantidad).toBe(400);
    expect(vistaOperario.ingredientes[0].stockActual).toBe(20_000);
  });

  it("calcula «producir N» contra stock y resalta faltantes exactos", () => {
    const alcanza = calcularPlanProduccion({
      receta: recetaTorta,
      cantidadAProducir: 5,
      mapaInsumos,
      rol: "DUENO",
    });
    expect(alcanza.puedeProducir).toBe(true);
    expect(alcanza.costoTeoricoTotal).toBe(51.5);

    const falta = calcularPlanProduccion({
      receta: recetaTorta,
      cantidadAProducir: 10, // requiere 2000 g mantequilla, hay 1000 g
      mapaInsumos,
      rol: "OPERARIO",
    });
    expect(falta.puedeProducir).toBe(false);
    expect(falta.costoTeoricoTotal).toBeNull();
    const mantequilla = falta.insumos.find(
      (i) => i.insumoId === "ins_mantequilla",
    );
    expect(mantequilla).toMatchObject({
      cantidadNecesaria: 2000,
      stockDisponible: 1000,
      faltante: 1000,
      suficiente: false,
      costoTeoricoSubtotal: null,
    });
  });

  it("confirmarProduccion consume lotes FEFO a través de almacén y calcula costo real vs teórico", async () => {
    const ctxDueno: Ctx = { empresaId: "emp_1", usuarioId: "u_due", rol: "DUENO" };
    const ctxOp: Ctx = { empresaId: "emp_1", usuarioId: "u_op", rol: "OPERARIO" };

    const almacen: PuertoAlmacenParaRecetas = {
      obtenerInsumosConCostos: vi.fn().mockResolvedValue([
        {
          id: "ins_harina",
          nombre: "Harina pastelera",
          unidad: "g",
          stockActual: 20_000,
          costoPromedioUnitario: 0.00975,
          lotesPrecioPendiente: 0,
        },
        {
          id: "ins_mantequilla",
          nombre: "Mantequilla sin sal",
          unidad: "g",
          stockActual: 1_000,
          costoPromedioUnitario: 0.032,
          lotesPrecioPendiente: 0,
        },
      ]),
      consumirInsumosParaProduccion: vi.fn().mockResolvedValue({
        costoRealTotal: 53.5, // ligeramente mayor que 51.5 teórico
        tienePrecioPendiente: false,
        detalle: [
          {
            insumoId: "ins_harina",
            insumoNombre: "Harina pastelera",
            costoRealSubtotal: 20,
            tienePrecioPendiente: false,
            consumos: [
              {
                loteId: "lote_a",
                codigoLote: "L-A",
                cantidadConsumida: 2000,
                costoUnitario: 0.01,
                costoSubtotal: 20,
                precioPendiente: false,
              },
            ],
          },
          {
            insumoId: "ins_mantequilla",
            insumoNombre: "Mantequilla sin sal",
            costoRealSubtotal: 33.5,
            tienePrecioPendiente: false,
            consumos: [
              {
                loteId: "lote_m1",
                codigoLote: "L-M1",
                cantidadConsumida: 1000,
                costoUnitario: 0.0335,
                costoSubtotal: 33.5,
                precioPendiente: false,
              },
            ],
          },
        ],
      }),
    };

    const repo: RecetasRepositorio = {
      listarRecetasBase: vi.fn().mockResolvedValue([recetaTorta]),
      obtenerRecetaBase: vi.fn().mockResolvedValue(recetaTorta),
      guardarReceta: vi.fn(),
      crearOrdenProduccion: vi.fn().mockImplementation(async (d) => ({
        id: "ord_1",
        codigo: d.codigo,
        recetaId: d.recetaId,
        recetaNombre: recetaTorta.nombre,
        cantidadProducida: d.cantidadProducida,
        unidadRendimiento: recetaTorta.unidadRendimiento,
        costoTeoricoTotal: d.costoTeoricoTotal,
        costoRealTotal: d.costoRealTotal,
        costoRealUnitario: d.costoRealTotal / d.cantidadProducida,
        variacionCostoPct: calcularVariacionCostoPct(
          d.costoTeoricoTotal,
          d.costoRealTotal,
        ),
        tienePreciosPendientes: d.tienePreciosPendientes,
        notas: d.notas,
        operarioNombre: "Carlos",
        confirmadaEn: d.confirmadaEn.toISOString(),
        consumos: d.consumos.map((c: { insumoId: string; loteId: string; codigoLote: string; cantidadConsumida: number; costoUnitario: number | null; costoSubtotal: number | null }, i: number) => ({
          id: `cp_${i}`,
          insumoId: c.insumoId,
          insumoNombre: "Insumo",
          unidad: "g" as const,
          loteId: c.loteId,
          codigoLote: c.codigoLote,
          cantidadConsumida: c.cantidadConsumida,
          costoUnitario: c.costoUnitario,
          costoSubtotal: c.costoSubtotal,
        })),
      })),
      listarOrdenesProduccion: vi.fn(),
      obtenerOrdenProduccion: vi.fn(),
    };

    const reloj = crearRelojFijo("2026-12-10T15:00:00Z");

    // Dueño recibe costo real vs teórico y variación
    const ordenDueno = await confirmarProduccion(
      ctxDueno,
      { recetaId: "rec_torta", cantidadAProducir: 5 },
      { repo, almacen, reloj, generarCodigo: () => "OP-20261210-0001" },
    );
    expect(almacen.consumirInsumosParaProduccion).toHaveBeenCalledOnce();
    expect(ordenDueno.costoTeoricoTotal).toBe(51.5);
    expect(ordenDueno.costoRealTotal).toBe(53.5);
    expect(ordenDueno.variacionCostoPct).toBe(3.9);

    // Operario recibe orden sin costos
    const ordenOp = await confirmarProduccion(
      ctxOp,
      { recetaId: "rec_torta", cantidadAProducir: 5 },
      { repo, almacen, reloj, generarCodigo: () => "OP-20261210-0002" },
    );
    expect(ordenOp.costoTeoricoTotal).toBeNull();
    expect(ordenOp.costoRealTotal).toBeNull();
    expect(ordenOp.consumos[0].costoUnitario).toBeNull();

    // Si falta stock, rechaza antes de consumir almacén
    await expect(
      confirmarProduccion(
        ctxDueno,
        { recetaId: "rec_torta", cantidadAProducir: 20 },
        { repo, almacen, reloj },
      ),
    ).rejects.toMatchObject({ codigo: "STOCK_INSUFICIENTE" });

    // listarRecetasConCostos oculta costos al operario
    const listaOp = await listarRecetasConCostos(ctxOp, { repo, almacen });
    expect(listaOp[0].costoTeoricoUnidad).toBeNull();
  });
});
