import type { CategoriaPlantilla, EstadoTarea } from "../api/tipos";

/** Perú (America/Lima) usa UTC-5 fijo todo el año (sin horario de verano). */
const OFFSET_LIMA_MS = 5 * 60 * 60 * 1000;
export const TOLERANCIA_VENCIMIENTO_MIN = 30;

export function fechaLimaISO(fecha: Date): string {
  const lima = new Date(fecha.getTime() - OFFSET_LIMA_MS);
  const y = lima.getUTCFullYear();
  const m = String(lima.getUTCMonth() + 1).padStart(2, "0");
  const d = String(lima.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function construirVencimientoLima(
  fechaYYYYMMDD: string,
  horaHHMM: string,
  toleranciaMinutos = TOLERANCIA_VENCIMIENTO_MIN,
): Date {
  const [y, m, d] = fechaYYYYMMDD.split("-").map(Number);
  const [hh, mm] = horaHHMM.split(":").map(Number);
  // Hora Lima (UTC-5) => sumar 5 horas para obtener instante UTC exacto.
  const utcBaseMs = Date.UTC(y, m - 1, d, hh + 5, mm, 0, 0);
  return new Date(utcBaseMs + toleranciaMinutos * 60_000);
}

export function calcularEstadoTarea(
  estadoActual: EstadoTarea,
  venceEn: Date,
  ahora: Date,
): EstadoTarea {
  if (estadoActual === "HECHA") return "HECHA";
  return ahora.getTime() > venceEn.getTime() ? "VENCIDA" : "PENDIENTE";
}

export interface PlantillaProgramable {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: CategoriaPlantilla;
  readonly frecuencia: "DIARIA" | "POR_TURNO" | "SEMANAL" | "A_DEMANDA";
  readonly horarios: readonly string[];
}

export interface EquipoProgramable {
  readonly id: string;
  readonly nombre: string;
  readonly areaId: string;
  readonly tipo?: string;
  readonly tMin: number;
  readonly tMax: number;
}

export interface AreaProgramable {
  readonly id: string;
  readonly nombre: string;
}

export interface TareaProgramadaBlueprint {
  readonly plantillaId: string;
  readonly areaId: string | null;
  readonly equipoId: string | null;
  readonly fecha: string;
  readonly horaProgramada: string;
  readonly claveProgramacion: string;
  readonly titulo: string;
  readonly subtitulo: string;
  readonly venceEn: Date;
}

export function construirTareasDelDia(params: {
  readonly fecha: string;
  readonly plantillas: readonly PlantillaProgramable[];
  readonly equipos: readonly EquipoProgramable[];
  readonly areas: readonly AreaProgramable[];
  readonly toleranciaMinutos?: number;
}): TareaProgramadaBlueprint[] {
  const tareas: TareaProgramadaBlueprint[] = [];
  const tolerancia = params.toleranciaMinutos ?? TOLERANCIA_VENCIMIENTO_MIN;

  for (const plantilla of params.plantillas) {
    if (plantilla.frecuencia === "A_DEMANDA" || plantilla.horarios.length === 0) {
      continue;
    }

    for (const hora of plantilla.horarios) {
      const venceEn = construirVencimientoLima(params.fecha, hora, tolerancia);

      if (plantilla.categoria === "TEMPERATURAS" && params.equipos.length > 0) {
        const equiposFrio = params.equipos.filter((eq) => eq.tipo !== "HORNO");
        const porArea = new Map<string, EquipoProgramable[]>();
        for (const eq of equiposFrio) {
          const lista = porArea.get(eq.areaId) ?? [];
          lista.push(eq);
          porArea.set(eq.areaId, lista);
        }

        const areasOrdenadas: AreaProgramable[] = [
          ...params.areas,
          ...Array.from(porArea.keys())
            .filter((id) => !params.areas.some((a) => a.id === id))
            .map((id) => ({ id, nombre: "Área" })),
        ];

        for (const area of areasOrdenadas) {
          const equiposDelArea = porArea.get(area.id);
          if (!equiposDelArea || equiposDelArea.length === 0) continue;
          const n = equiposDelArea.length;
          tareas.push({
            plantillaId: plantilla.id,
            areaId: area.id,
            equipoId: null,
            fecha: params.fecha,
            horaProgramada: hora,
            claveProgramacion: `${params.fecha}|${hora}|temp-area:${area.id}`,
            titulo: `Temperatura · ${area.nombre}`,
            subtitulo: `Turno ${hora} · ${n} ${n === 1 ? "equipo" : "equipos"}`,
            venceEn,
          });
        }
      } else if (plantilla.categoria === "LIMPIEZA" && params.areas.length > 0) {
        for (const area of params.areas) {
          tareas.push({
            plantillaId: plantilla.id,
            areaId: area.id,
            equipoId: null,
            fecha: params.fecha,
            horaProgramada: hora,
            claveProgramacion: `${params.fecha}|${hora}|area:${area.id}`,
            titulo: `Limpieza · ${area.nombre}`,
            subtitulo: `Turno ${hora}`,
            venceEn,
          });
        }
      } else {
        tareas.push({
          plantillaId: plantilla.id,
          areaId: null,
          equipoId: null,
          fecha: params.fecha,
          horaProgramada: hora,
          claveProgramacion: `${params.fecha}|${hora}|general`,
          titulo: plantilla.nombre,
          subtitulo: `Programado ${hora}`,
          venceEn,
        });
      }
    }
  }

  return tareas;
}
