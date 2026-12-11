import { CeldaTarea, iconoSeguro } from "@/shared/ui";
import type { TareaHoyDTO } from "../api/tipos";

/** Hora actual en Lima como "HH:mm", para comparar con horaProgramada. */
export function horaLima(): string {
  return new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
}

/** Estado visible de una tarea de hoy: Vencido, Firmado, Fuera de rango, Pendiente o su hora. */
export function estadoTarea(t: TareaHoyDTO, ahora = horaLima()) {
  if (t.estado === "VENCIDA") return { tono: "alerta" as const, texto: "Vencido" };
  if (t.estado === "HECHA") return t.fueraDeRango ? { tono: "alerta" as const, texto: "Fuera de rango" } : { tono: "ok" as const, texto: "Firmado" };
  return t.horaProgramada <= ahora ? { tono: "pendiente" as const, texto: "Pendiente" } : { tono: "neutral" as const, texto: t.horaProgramada };
}

/**
 * Celda de una tarea de Hoy (M1). Pendiente o vencida abre el formulario; firmada abre el registro.
 * `volverA`: plantillaId para que el formulario regrese a la vista de ese formulario y no a Hoy.
 */
export function CeldaTareaHoy({ tarea: t, volverA }: { tarea: TareaHoyDTO; volverA?: string }) {
  const href = t.estado === "HECHA" ? (t.registroId ? `/registros/${t.registroId}` : undefined) : `/hoy/${t.id}${volverA ? `?de=${encodeURIComponent(volverA)}` : ""}`;
  return <CeldaTarea icono={iconoSeguro(t.icono)} titulo={t.titulo} subtitulo={t.subtitulo} estado={estadoTarea(t)} href={href} />;
}
