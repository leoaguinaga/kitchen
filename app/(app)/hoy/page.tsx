import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { TareaHoyDTO } from "@/features/registros";
import { listarInsumos, listarLotesPrecioPendiente } from "@/features/almacen/api/consultas";
import { obtenerPanelDueno, obtenerTareasHoy } from "@/features/registros/api/consultas";
import { CeldaTareaHoy, horaLima } from "@/features/registros/ui/celda-tarea-hoy";
import { ResumenDueno, type AlertaExtra } from "@/features/registros/ui/resumen-dueno";
import { requireSesion } from "@/shared/auth";
import { Avatar, Icono, Lista, Progreso, SeccionLista, TituloGrande } from "@/shared/ui";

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
  if (sesion.rol === "DUENO") return <Resumen empresa={sesion.empresaNombre} />;

  const [hoy, panel] = await Promise.all([obtenerTareasHoy(), sesion.rol === "SUPERVISOR" ? obtenerPanelDueno() : Promise.resolve(null)]);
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
        {panel && panel.pendientesVistoBueno > 0 ? (
          <Link href="/registros?resultado=visto&vista=equipo" className="flex items-center gap-3 rounded-lg bg-info-soft p-4 transition-transform duration-150 active:scale-[0.99]">
            <Icono nombre="bell" tamano={20} className="shrink-0 text-info" />
            <span className="min-w-0 flex-1 text-subheadline">
              <span className="font-semibold">
                {panel.pendientesVistoBueno === 1 ? "1 acción correctiva espera" : `${panel.pendientesVistoBueno} acciones correctivas esperan`} tu visto bueno
              </span>
            </span>
            <Icono nombre="chevron-right" tamano={16} className="text-fg-tertiary" />
          </Link>
        ) : null}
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
                    <CeldaTareaHoy key={t.id} tarea={t} />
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

/** M4 / W7 · Resumen del dueño. */
async function Resumen({ empresa }: { empresa: string }) {
  const [panel, hoy, insumos, sinPrecio] = await Promise.all([
    obtenerPanelDueno(),
    obtenerTareasHoy(),
    listarInsumos({ soloActivos: true }).catch(() => []),
    listarLotesPrecioPendiente().catch(() => []),
  ]);
  const porVencer = insumos.filter((i) => i.porVencer);
  const extras: AlertaExtra[] = [];
  if (porVencer.length > 0)
    extras.push({
      id: "por-vencer",
      icono: "package",
      titulo: porVencer.length === 1 ? `${porVencer[0].nombre} por vencer` : `${porVencer.length} insumos por vencer`,
      subtitulo: porVencer.map((i) => i.nombre).slice(0, 3).join(", "),
      etiqueta: { tono: "pendiente", texto: "7 días" },
      href: "/almacen",
    });
  if (sinPrecio.length > 0)
    extras.push({
      id: "sin-precio",
      icono: "package",
      titulo: sinPrecio.length === 1 ? "1 lote con precio pendiente" : `${sinPrecio.length} lotes con precio pendiente`,
      subtitulo: "Complétalo con la factura",
      etiqueta: { tono: "info", texto: "Completar" },
      href: "/almacen",
    });
  return <ResumenDueno empresa={empresa} panel={panel} tareas={hoy.tareas} insumosPorVencer={porVencer.length} extras={extras} />;
}

function Grupo({ id, titulo, tareas }: { id: string; titulo: string; tareas: TareaHoyDTO[] }) {
  if (tareas.length === 0) return null;
  return (
    <SeccionLista id={id} titulo={titulo} accesorio={tareas.length}>
      <Lista>
        {tareas.map((t) => (
          <CeldaTareaHoy key={t.id} tarea={t} />
        ))}
      </Lista>
    </SeccionLista>
  );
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
