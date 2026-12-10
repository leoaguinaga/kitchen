import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { TareaHoyDTO } from "@/features/registros";
import { obtenerTareasHoy } from "@/features/registros/api/consultas";
import { requireSesion } from "@/shared/auth";
import { Avatar, CeldaTarea, Icono, iconoSeguro, Lista, Progreso, SeccionLista, TituloGrande } from "@/shared/ui";
import { EnConstruccion } from "../en-construccion";

export const metadata: Metadata = { title: "Hoy" };

export default function Hoy() {
  return (
    <Suspense fallback={<Esqueleto />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const sesion = await requireSesion();
  // El resumen del dueño (M4) llega en E1-21.
  if (sesion.rol === "DUENO") return <EnConstruccion titulo="Resumen" icono="home" etapa="E1 · Registros (E1-21)" />;

  const hoy = await obtenerTareasHoy();
  const ahora = horaLima();
  const vencidas = hoy.tareas.filter((t) => t.estado === "VENCIDA");
  const pendientes = hoy.tareas.filter((t) => t.estado === "PENDIENTE");
  const enCurso = pendientes.filter((t) => t.horaProgramada <= ahora);
  const despues = pendientes.filter((t) => t.horaProgramada > ahora);
  const hechas = hoy.tareas.filter((t) => t.estado === "HECHA");
  const siguiente = [...enCurso, ...despues][0];

  return (
    <main className="flex flex-col gap-6">
      <TituloGrande
        antetitulo={fechaLarga(hoy.fecha)}
        titulo="Hoy"
        accesorio={
          <Link href="/perfil" aria-label="Mi perfil" className="rounded-full transition-transform duration-150 active:scale-95">
            <Avatar nombre={sesion.nombre} />
          </Link>
        }
      />

      <div className="flex flex-col gap-6 px-4 lg:max-w-2xl lg:px-0">
        {hoy.total === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg bg-surface px-6 py-10 text-center">
            <span className="flex size-11 items-center justify-center rounded-md bg-brand-soft text-brand">
              <Icono nombre="clipboard" />
            </span>
            <p className="text-headline">No hay registros para hoy</p>
            <p className="text-subheadline text-fg-secondary">Cuando tu empresa programe registros, aparecerán aquí.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3 rounded-lg bg-surface p-4">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-headline">Registros de hoy</h2>
                <p className="text-subheadline text-fg-secondary tabular-nums">
                  <span className="text-title-2 text-fg">{hoy.hechas}</span> de {hoy.total}
                </p>
              </div>
              <Progreso valor={hoy.hechas} max={hoy.total} etiqueta="Registros de hoy" />
              {siguiente ? (
                <p className="flex items-center gap-1.5 text-footnote text-fg-secondary">
                  <Icono nombre="clock" tamano={14} />
                  Siguiente: {siguiente.titulo} a las {siguiente.horaProgramada}
                </p>
              ) : hoy.hechas === hoy.total ? (
                <p className="flex items-center gap-1.5 text-footnote text-ok">
                  <Icono nombre="check" tamano={14} />
                  Todo firmado por hoy.
                </p>
              ) : null}
            </div>

            <Grupo id="atrasado" titulo="Atrasado" tareas={vencidas} />
            <Grupo id="ahora" titulo="Ahora" tareas={enCurso} />
            <Grupo id="despues" titulo="Más tarde" tareas={despues} />

            {hechas.length > 0 ? (
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg bg-surface px-4 py-3.5 [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-2.5 text-body">
                    <Icono nombre="check" tamano={18} className="text-ok" />
                    {hechas.length === 1 ? "1 registro firmado" : `${hechas.length} registros firmados`}
                  </span>
                  <Icono nombre="chevron-right" tamano={16} className="text-fg-tertiary transition-transform duration-200 ease-out group-open:rotate-90" />
                </summary>
                <Lista className="mt-2">
                  {hechas.map((t) => (
                    <Celda key={t.id} tarea={t} />
                  ))}
                </Lista>
              </details>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}

function Grupo({ id, titulo, tareas }: { id: string; titulo: string; tareas: TareaHoyDTO[] }) {
  if (tareas.length === 0) return null;
  return (
    <SeccionLista id={id} titulo={titulo} accesorio={tareas.length}>
      <Lista>
        {tareas.map((t) => (
          <Celda key={t.id} tarea={t} />
        ))}
      </Lista>
    </SeccionLista>
  );
}

function Celda({ tarea: t }: { tarea: TareaHoyDTO }) {
  const estado =
    t.estado === "VENCIDA"
      ? { tono: "alerta" as const, texto: "Vencido" }
      : t.estado === "HECHA"
        ? t.fueraDeRango
          ? { tono: "alerta" as const, texto: "Fuera de rango" }
          : { tono: "ok" as const, texto: "Firmado" }
        : t.horaProgramada <= horaLima()
          ? { tono: "pendiente" as const, texto: "Pendiente" }
          : { tono: "neutral" as const, texto: t.horaProgramada };
  const href = t.estado === "HECHA" ? (t.registroId ? `/registros/${t.registroId}` : undefined) : `/hoy/${t.id}`;
  return <CeldaTarea icono={iconoSeguro(t.icono)} titulo={t.titulo} subtitulo={t.subtitulo} estado={estado} href={href} />;
}

/** Hora actual en Lima como "HH:mm", para comparar con horaProgramada. */
function horaLima(): string {
  return new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
}

/** "2026-12-10" → "Jueves 10 de diciembre". */
function fechaLarga(fechaISO: string): string {
  const texto = new Intl.DateTimeFormat("es-PE", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${fechaISO}T12:00:00Z`));
  return texto.charAt(0).toUpperCase() + texto.slice(1).replace(",", "");
}

function Esqueleto() {
  return (
    <div className="flex animate-pulse flex-col gap-6 px-4 pt-1 lg:px-0" aria-hidden>
      <div className="flex flex-col gap-2">
        <div className="h-5 w-40 rounded-full bg-sunken" />
        <div className="h-10 w-24 rounded-md bg-sunken" />
      </div>
      <div className="h-24 rounded-lg bg-surface" />
      <div className="h-48 rounded-lg bg-surface" />
    </div>
  );
}
