import { z } from "zod";

/**
 * Ficha de alta de una empresa. Todas las cantidades van en la unidad base del insumo:
 * g (peso), ml (volumen) o u (unidades). 2,5 kg → 2500. Montos en soles.
 */

const texto = (min: number, max: number) => z.string().trim().min(min).max(max);

export const personaFicha = z.object({
  nombre: texto(2, 120).describe("Nombre completo."),
  dni: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9]{6,15}$/, "DNI o documento: 6 a 15 letras o números.")
    .describe("DNI o carné de extranjería. Es el usuario para ingresar."),
  rol: z.enum(["DUENO", "SUPERVISOR", "OPERARIO"]),
  email: z.email().optional().describe("Opcional. Si falta, se genera uno interno."),
});

export const equipoFicha = z
  .object({
    nombre: texto(2, 80),
    codigo: texto(1, 20).optional().describe("Código en planta, p. ej. CF-01."),
    tipo: z.enum(["CAMARA_FRIO", "REFRIGERADORA", "CONGELADORA", "HORNO", "VITRINA_FRIA", "OTRO"]),
    tMin: z.number().describe("Temperatura mínima aceptable en °C."),
    tMax: z.number().describe("Temperatura máxima aceptable en °C."),
  })
  .refine((e) => e.tMin < e.tMax, { message: "tMin debe ser menor que tMax." });

export const areaFicha = z.object({
  nombre: texto(2, 80),
  descripcion: texto(1, 200).optional(),
  equipos: z.array(equipoFicha).default([]),
});

export const stockInicialFicha = z.object({
  cantidad: z.number().int().positive().describe("En la unidad base del insumo (g, ml o u)."),
  codigoLote: texto(1, 60).describe("Lote del proveedor o uno interno, p. ej. INICIAL-2026-12."),
  fechaVencimiento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha AAAA-MM-DD.")
    .optional(),
  precioTotal: z.number().min(0).optional().describe("Soles por todo el lote. Si falta, queda con precio pendiente."),
  proveedor: texto(2, 120).optional(),
});

export const insumoFicha = z.object({
  nombre: texto(2, 120),
  categoria: texto(1, 80).optional(),
  unidad: z.enum(["g", "ml", "u"]).describe("Unidad base. No se puede cambiar después."),
  stockMinimo: z.number().int().min(0).optional().describe("En la unidad base."),
  stockInicial: stockInicialFicha.optional(),
});

export const recetaFicha = z.object({
  nombre: texto(2, 120),
  codigo: texto(1, 30).optional(),
  descripcion: texto(1, 300).optional(),
  rendimientoUnidades: z.number().int().positive().describe("Cuántas unidades rinde una tanda."),
  unidadRendimiento: texto(1, 30).default("unidad").describe("torta, porción, unidad…"),
  mermaPct: z.number().min(0).max(80).optional(),
  precioVenta: z.number().min(0).optional().describe("Soles por unidad de rendimiento."),
  ingredientes: z
    .array(
      z.object({
        insumo: texto(2, 120).describe("Nombre del insumo tal como está en la ficha o en almacén."),
        cantidad: z.number().int().positive().describe("En la unidad base del insumo."),
      }),
    )
    .min(1),
});

export const fichaEmpresa = z
  .object({
    empresa: z.object({
      nombre: texto(2, 160).describe("Razón social o nombre comercial."),
      ruc: z
        .string()
        .regex(/^\d{11}$/, "RUC de 11 dígitos.")
        .optional()
        .describe("Identifica a la empresa: si ya existe, se completa. Si no tiene RUC, déjalo vacío: se usa el DNI o carné del dueño."),
    }),
    personal: z.array(personaFicha).default([]).describe("Debe haber al menos un DUENO (nuevo o ya existente)."),
    areas: z.array(areaFicha).default([]),
    insumos: z.array(insumoFicha).default([]),
    recetas: z.array(recetaFicha).default([]),
  })
  .superRefine((f, ctx) => {
    if (!f.empresa.ruc && !f.personal.some((p) => p.rol === "DUENO")) {
      ctx.addIssue({ code: "custom", path: ["personal"], message: "Sin RUC, la ficha debe traer al dueño (rol DUENO) con su DNI o carné." });
    }
  });

export type FichaEmpresa = z.infer<typeof fichaEmpresa>;

/** Con RUC, la empresa se reconoce por RUC; sin RUC, por el DNI o carné del primer dueño de la ficha (en minúsculas, como el usuario). */
export function identificarEmpresa(f: FichaEmpresa): { ruc: string } | { documentoTitular: string } {
  if (f.empresa.ruc) return { ruc: f.empresa.ruc };
  const dueno = f.personal.find((p) => p.rol === "DUENO");
  return { documentoTitular: (dueno?.dni ?? "").trim().toLowerCase() };
}

/** Texto corto para informes: «RUC …» o «Documento …». */
export const etiquetaIdentidad = (id: { ruc?: string | null; documentoTitular?: string | null }) =>
  id.ruc ? `RUC ${id.ruc}` : id.documentoTitular ? `Documento ${id.documentoTitular}` : "sin RUC ni documento";

/** Para comparar nombres sin tildes, mayúsculas ni espacios de más. */
export const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/\s+/g, " ").trim().toLowerCase();
