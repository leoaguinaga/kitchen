import "server-only";
import {
  CategoriaPlantilla,
  FrecuenciaPlantilla,
  Prisma,
  prisma,
  type PrismaClient,
} from "@/shared/db";
import type { CampoPlantillaDTO } from "../api/tipos";

export interface DefinicionPlantillaBase {
  readonly codigo: string;
  readonly nombre: string;
  readonly descripcion: string;
  readonly norma: string;
  readonly bloqueadaPorNorma: boolean;
  readonly version: number;
  readonly categoria: CategoriaPlantilla;
  readonly icono: string;
  readonly frecuencia: FrecuenciaPlantilla;
  readonly horarios: readonly string[];
  readonly fotoObligatoria: boolean;
  readonly campos: readonly CampoPlantillaDTO[];
}

export const PLANTILLAS_BASE_RM1020: readonly DefinicionPlantillaBase[] = [
  {
    codigo: "RM-1020-TEMP",
    nombre: "Control de temperatura de cámaras",
    descripcion:
      "Registro de temperatura de cámaras de frío, refrigeradoras, congeladoras y vitrinas.",
    norma: "RM 1020-2010/MINSA",
    bloqueadaPorNorma: true,
    version: 1,
    categoria: CategoriaPlantilla.TEMPERATURAS,
    icono: "thermometer",
    frecuencia: FrecuenciaPlantilla.POR_TURNO,
    horarios: ["08:00", "13:00", "18:00"],
    fotoObligatoria: true,
    campos: [
      {
        clave: "temperatura_c",
        etiqueta: "Temperatura medida",
        tipo: "numero",
        requerido: true,
        unidad: "°C",
        min: 0,
        max: 4,
        ayuda: "Lee el termómetro calibrado antes de abrir la puerta.",
      },
      {
        clave: "puerta_sello_ok",
        etiqueta: "Empaquetadura y cierre en buen estado",
        tipo: "verificacion",
        requerido: true,
        critico: true,
      },
      {
        clave: "observacion",
        etiqueta: "Observaciones",
        tipo: "texto",
        requerido: false,
        multilinea: true,
      },
    ],
  },
  {
    codigo: "RM-1020-REC",
    nombre: "Recepción de materia prima",
    descripcion:
      "Control de proveedor, lote, vencimiento, temperatura y estado físico al recibir insumos.",
    norma: "RM 1020-2010/MINSA",
    bloqueadaPorNorma: true,
    version: 1,
    categoria: CategoriaPlantilla.RECEPCION,
    icono: "package-check",
    frecuencia: FrecuenciaPlantilla.A_DEMANDA,
    horarios: [],
    fotoObligatoria: true,
    campos: [
      { clave: "proveedor", etiqueta: "Proveedor", tipo: "texto", requerido: true },
      {
        clave: "insumo",
        etiqueta: "Insumo recibido",
        tipo: "texto",
        requerido: true,
      },
      {
        clave: "lote",
        etiqueta: "Número de lote",
        tipo: "texto",
        requerido: true,
      },
      {
        clave: "fecha_vencimiento",
        etiqueta: "Fecha de vencimiento",
        tipo: "fecha",
        requerido: true,
      },
      {
        clave: "temperatura_c",
        etiqueta: "Temperatura al recibir",
        tipo: "numero",
        requerido: false,
        unidad: "°C",
        min: 0,
        max: 8,
      },
      {
        clave: "envase_integro",
        etiqueta: "Envase íntegro, limpio y rotulado",
        tipo: "verificacion",
        requerido: true,
        critico: true,
      },
      {
        clave: "observacion",
        etiqueta: "Observaciones",
        tipo: "texto",
        requerido: false,
        multilinea: true,
      },
    ],
  },
  {
    codigo: "RM-1020-POES",
    nombre: "Limpieza y desinfección de áreas",
    descripcion:
      "Verificación diaria POES de superficies de contacto, utensilios, pisos y drenajes.",
    norma: "RM 1020-2010/MINSA · POES",
    bloqueadaPorNorma: true,
    version: 1,
    categoria: CategoriaPlantilla.LIMPIEZA,
    icono: "sparkles",
    frecuencia: FrecuenciaPlantilla.DIARIA,
    horarios: ["07:30", "19:00"],
    fotoObligatoria: true,
    campos: [
      {
        clave: "mesas_acero",
        etiqueta: "Mesas de acero lavadas y desinfectadas",
        tipo: "verificacion",
        requerido: true,
        critico: true,
      },
      {
        clave: "pisos_drenajes",
        etiqueta: "Pisos, canaletas y drenajes limpios",
        tipo: "verificacion",
        requerido: true,
        critico: true,
      },
      {
        clave: "utensilios_bandejas",
        etiqueta: "Bandejas, batidoras y utensilios higienizados",
        tipo: "verificacion",
        requerido: true,
        critico: true,
      },
      {
        clave: "desinfectante_usado",
        etiqueta: "Desinfectante y concentración",
        tipo: "opcion",
        requerido: true,
        opciones: [
          "Hipoclorito 100 ppm",
          "Hipoclorito 200 ppm",
          "Amonio cuaternario",
        ],
      },
      {
        clave: "observacion",
        etiqueta: "Observaciones",
        tipo: "texto",
        requerido: false,
        multilinea: true,
      },
    ],
  },
  {
    codigo: "RM-1020-HIG",
    nombre: "Higiene y salud del personal",
    descripcion:
      "Control diario de uniforme, gorro, lavado de manos, uñas y ausencia de síntomas.",
    norma: "RM 1020-2010/MINSA",
    bloqueadaPorNorma: true,
    version: 1,
    categoria: CategoriaPlantilla.HIGIENE_PERSONAL,
    icono: "user-check",
    frecuencia: FrecuenciaPlantilla.DIARIA,
    horarios: ["07:00"],
    fotoObligatoria: false,
    campos: [
      {
        clave: "personal",
        etiqueta: "Verificación por persona",
        tipo: "persona_checklist",
        requerido: true,
        critico: true,
        items: [
          {
            clave: "uniforme_limpio",
            etiqueta: "Uniforme, gorro y calzado limpios",
          },
          {
            clave: "manos_unas",
            etiqueta: "Manos limpias, uñas cortas sin esmalte ni joyas",
          },
          {
            clave: "sin_sintomas",
            etiqueta: "Sin heridas abiertas ni síntomas respiratorios/digestivos",
          },
        ],
      },
      {
        clave: "observacion",
        etiqueta: "Observaciones",
        tipo: "texto",
        requerido: false,
        multilinea: true,
      },
    ],
  },
  {
    codigo: "RM-449-PCC",
    nombre: "Temperatura de cocción / enfriamiento (PCC)",
    descripcion:
      "Control de punto crítico de cocción interna y enfriamiento seguro.",
    norma: "RM 449-2006/MINSA · HACCP",
    bloqueadaPorNorma: true,
    version: 1,
    categoria: CategoriaPlantilla.COCCION_PCC,
    icono: "flame",
    frecuencia: FrecuenciaPlantilla.DIARIA,
    horarios: ["11:00", "16:00"],
    fotoObligatoria: true,
    campos: [
      {
        clave: "producto",
        etiqueta: "Producto / lote",
        tipo: "texto",
        requerido: true,
      },
      {
        clave: "temperatura_centro_c",
        etiqueta: "Temperatura en el centro térmico",
        tipo: "numero",
        requerido: true,
        unidad: "°C",
        min: 75,
        max: 105,
      },
      {
        clave: "tiempo_min",
        etiqueta: "Tiempo de cocción",
        tipo: "numero",
        requerido: true,
        unidad: "min",
        min: 1,
        max: 240,
      },
      {
        clave: "observacion",
        etiqueta: "Observaciones",
        tipo: "texto",
        requerido: false,
        multilinea: true,
      },
    ],
  },
];

export async function sembrarPlantillasBase(
  empresaId: string,
  cliente: PrismaClient = prisma,
): Promise<number> {
  for (const p of PLANTILLAS_BASE_RM1020) {
    await cliente.plantilla.upsert({
      where: {
        empresaId_codigo_version: {
          empresaId,
          codigo: p.codigo,
          version: p.version,
        },
      },
      update: {
        nombre: p.nombre,
        descripcion: p.descripcion,
        norma: p.norma,
        bloqueadaPorNorma: p.bloqueadaPorNorma,
        categoria: p.categoria,
        icono: p.icono,
        frecuencia: p.frecuencia,
        horarios: [...p.horarios],
        fotoObligatoria: p.fotoObligatoria,
        campos: p.campos as unknown as Prisma.InputJsonValue,
        activa: true,
      },
      create: {
        empresaId,
        codigo: p.codigo,
        nombre: p.nombre,
        descripcion: p.descripcion,
        norma: p.norma,
        bloqueadaPorNorma: p.bloqueadaPorNorma,
        version: p.version,
        categoria: p.categoria,
        icono: p.icono,
        frecuencia: p.frecuencia,
        horarios: [...p.horarios],
        fotoObligatoria: p.fotoObligatoria,
        campos: p.campos as unknown as Prisma.InputJsonValue,
        activa: true,
      },
    });
  }
  return PLANTILLAS_BASE_RM1020.length;
}
