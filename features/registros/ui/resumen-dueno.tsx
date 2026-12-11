/* eslint-disable @next/next/no-img-element -- fotos firmadas desde R2 con URL temporal. */
import Link from "next/link";
import { EtiquetaEstado, Icono, Lista, Progreso, cn, iconoSeguro, type NombreIcono } from "@/shared/ui";
import type { PanelDuenoDTO, TareaHoyDTO } from "../api/tipos";
import { diaCorto, fechaLarga, hora, resultadoRegistro } from "./formato";

export type AlertaExtra = { id: string; icono: NombreIcono; titulo: string; subtitulo: string; etiqueta: { tono: "alerta" | "pendiente" | "info"; texto: string }; href: string };

type Props = {
  empresa: string;
  panel: PanelDuenoDTO;
  tareas: readonly TareaHoyDTO[];
  insumosPorVencer: number;
  /** Alertas de almacén (lotes por vencer, precios pendientes). */
  extras: readonly AlertaExtra[];
};

/** M4 (celular) y W7 (web) · Resumen del dueño: cumplimiento del día, lo que requiere atención y evidencias. */
export function ResumenDueno({ empresa, panel, tareas, insumosPorVencer, extras }: Props) {
  const fueraTitulos = panel.registrosRecientes.filter((r) => r.fueraDeRango).map((r) => r.equipoNombre ?? r.titulo);
  const vencidas = tareas.filter((t) => t.estado === "VENCIDA");
  const alertas = [
    ...panel.alertas.map((a) => ({
      id: a.id,
      icono: (a.tipo === "VENCIDA" ? "clock" : "alert") as NombreIcono,
      titulo: a.titulo,
      subtitulo: a.tipo === "VENCIDA" ? a.subtitulo : `Acción correctiva · ${hora(a.hora)}`,
      etiqueta: a.tipo === "VENCIDA" ? { tono: "alerta" as const, texto: "Atrasado" } : { tono: "info" as const, texto: "Revisar" },
      href: a.href,
    })),
    ...extras,
  ];

  return (
    <main className="flex flex-col gap-6 lg:gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3 px-4 pt-1 lg:px-0">
        <div className="min-w-0">
          <p className="text-subheadline-strong text-fg-secondary">{empresa}</p>
          <h1 className="text-large-title">Resumen</h1>
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <span className="flex h-9 items-center rounded-full bg-sunken px-3.5 text-subheadline-strong">Hoy · {diaCorto(`${panel.fecha}T12:00:00-05:00`)}</span>
          <Link href="/registros" className="flex h-9 items-center gap-1.5 rounded-full bg-sunken px-3.5 text-subheadline-strong transition-transform duration-150 active:scale-[0.97]">
            Descargar expediente
          </Link>
        </div>
      </header>
      <p className="-mt-4 px-4 text-subheadline text-fg-secondary lg:hidden">{fechaLarga(panel.fecha)}</p>

      <section aria-label="Indicadores de hoy" className="grid grid-cols-2 gap-3 px-4 lg:grid-cols-4 lg:gap-4 lg:px-0">
        <Indicador titulo="Cumplimiento" valor={`${panel.cumplimientoPct}%`} detalle={`${panel.tareasHechas} de ${panel.tareasTotal} registros`} tono={panel.cumplimientoPct >= 90 ? "normal" : "alerta"} />
        <Indicador titulo="Fuera de rango" valor={String(panel.fueraDeRangoHoy)} detalle={panel.fueraDeRangoHoy ? Array.from(new Set(fueraTitulos)).slice(0, 2).join(" · ") || "hoy" : "Todo dentro del rango"} tono={panel.fueraDeRangoHoy ? "peligro" : "normal"} />
        <Indicador titulo="Atrasados" valor={String(panel.tareasVencidas)} detalle={vencidas[0]?.titulo ?? "Nada atrasado"} tono={panel.tareasVencidas ? "alerta" : "normal"} />
        <Indicador titulo="Por vencer" valor={String(insumosPorVencer)} detalle={insumosPorVencer === 1 ? "insumo en 7 días" : "insumos en 7 días"} tono="normal" />
      </section>

      <div className="grid grid-cols-1 items-start gap-6 px-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-4 lg:px-0">
        <div className="order-2 flex flex-col gap-6 lg:order-1 lg:gap-4">
          <PorFormulario tareas={tareas} />
          <Tarjeta titulo="Registros de hoy" accesorio={<Link href="/registros" className="text-subheadline text-brand">Ver todos</Link>}>
            {panel.registrosRecientes.length === 0 ? (
              <p className="text-subheadline text-fg-secondary">Todavía no se firmó nada hoy.</p>
            ) : (
              <ul className="-mx-1 flex flex-col">
                {panel.registrosRecientes.slice(0, 6).map((r) => (
                  <li key={r.id}>
                    <Link href={`/registros/${r.id}`} className="flex items-center gap-3 rounded-md px-1 py-2 hover:bg-canvas">
                      <span className="w-11 shrink-0 text-subheadline text-fg-secondary tabular-nums">{hora(r.firmadoEn)}</span>
                      <span className="min-w-0 flex-1 truncate text-subheadline">{r.titulo}</span>
                      <span className="hidden truncate text-footnote text-fg-secondary sm:block">{r.firmanteNombre}</span>
                      <EtiquetaEstado tono={resultadoRegistro(r).tono}>{resultadoRegistro(r).texto}</EtiquetaEstado>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </div>

        <div className="order-1 flex flex-col gap-6 lg:order-2 lg:gap-4">
          <section aria-labelledby="atencion" className="flex flex-col gap-2 lg:rounded-lg lg:bg-surface lg:p-5">
            <div className="flex items-center justify-between gap-3 px-1 lg:px-0">
              <h2 id="atencion" className="flex items-center gap-2 text-title-3 lg:text-headline">
                <Icono nombre="bell" tamano={18} className="hidden lg:block" />
                Requiere tu atención
              </h2>
              <span className="text-subheadline text-fg-secondary tabular-nums">{alertas.length}</span>
            </div>
            {alertas.length === 0 ? (
              <p className="flex items-center gap-2 rounded-lg bg-surface p-4 text-subheadline text-fg-secondary lg:p-0">
                <Icono nombre="check" tamano={16} className="text-ok" />
                Nada pendiente. Todo en orden.
              </p>
            ) : (
              <Lista className="lg:rounded-none">
                {alertas.slice(0, 6).map((a) => (
                  <Link key={a.id} href={a.href} className="relative flex min-h-[62px] items-center gap-3 py-2.5 pr-3 pl-4 transition-colors duration-150 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-[62px] not-first:before:h-px not-first:before:bg-line active:bg-sunken lg:px-0 lg:not-first:before:left-12">
                    <span className={cn("flex size-[34px] shrink-0 items-center justify-center rounded-[9px]", a.etiqueta.tono === "alerta" ? "bg-danger-soft text-danger" : a.etiqueta.tono === "pendiente" ? "bg-warn-soft text-warn" : "bg-info-soft text-info")}>
                      <Icono nombre={a.icono} tamano={18} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-subheadline-strong">{a.titulo}</span>
                      <span className="truncate text-footnote text-fg-secondary">{a.subtitulo}</span>
                    </span>
                    <EtiquetaEstado tono={a.etiqueta.tono}>{a.etiqueta.texto}</EtiquetaEstado>
                    <Icono nombre="chevron-right" tamano={16} className="shrink-0 text-fg-tertiary lg:hidden" />
                  </Link>
                ))}
              </Lista>
            )}
          </section>

          <Tarjeta
            titulo="Evidencias recientes"
            icono="camera"
            accesorio={
              panel.ultimasEvidencias.length > 0 ? (
                <Link href="/registros/evidencias" className="text-subheadline text-brand">
                  Ver todas
                </Link>
              ) : null
            }
          >
            {panel.ultimasEvidencias.length === 0 ? (
              <p className="text-subheadline text-fg-secondary">Aún no hay fotos.</p>
            ) : (
              <ul className="grid grid-cols-4 gap-2">
                {panel.ultimasEvidencias.slice(0, 8).map((e) => (
                  <li key={e.id}>
                    <Link href={`/registros/${e.registroId}`} className="relative block aspect-square overflow-hidden rounded-md bg-sunken">
                      <img src={e.urlLectura} alt={`${e.tituloRegistro}, ${hora(e.tomadaEn)}`} loading="lazy" className="size-full object-cover" />
                      <span className={cn("absolute inset-x-0 bottom-0 py-0.5 text-center text-caption text-white tabular-nums", e.fueraDeRango ? "bg-danger/80" : "bg-black/45")}>{hora(e.tomadaEn)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </div>
      </div>
    </main>
  );
}

function Indicador({ titulo, valor, detalle, tono }: { titulo: string; valor: string; detalle: string; tono: "normal" | "alerta" | "peligro" }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-surface p-4">
      <p className="text-subheadline text-fg-secondary">{titulo}</p>
      <p className={cn("text-data-lg tabular-nums", tono === "alerta" && valor !== "0" ? "text-warn" : tono === "peligro" && valor !== "0" ? "text-danger" : "text-fg")}>{valor}</p>
      <p className="truncate text-footnote text-fg-secondary">{detalle}</p>
    </div>
  );
}

function Tarjeta({ titulo, icono, accesorio, children }: { titulo: string; icono?: NombreIcono; accesorio?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg bg-surface p-4 lg:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-headline">
          {icono ? <Icono nombre={icono} tamano={18} /> : null}
          {titulo}
        </h2>
        {accesorio}
      </div>
      {children}
    </section>
  );
}

/** "Por formulario": cuántos registros de cada formulario van hechos hoy. */
function PorFormulario({ tareas }: { tareas: readonly TareaHoyDTO[] }) {
  const grupos = new Map<string, { nombre: string; icono: string; total: number; hechas: number; vencidas: number; fuera: number }>();
  for (const t of tareas) {
    const g = grupos.get(t.plantillaId) ?? { nombre: t.plantillaNombre, icono: t.icono, total: 0, hechas: 0, vencidas: 0, fuera: 0 };
    g.total++;
    if (t.estado === "HECHA") g.hechas++;
    if (t.estado === "VENCIDA") g.vencidas++;
    if (t.fueraDeRango) g.fuera++;
    grupos.set(t.plantillaId, g);
  }
  return (
    <Tarjeta titulo="Por formulario" accesorio={<span className="text-footnote text-fg-secondary">hoy</span>}>
      {grupos.size === 0 ? (
        <p className="text-subheadline text-fg-secondary">No hay registros programados hoy.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {Array.from(grupos.entries()).map(([plantillaId, g]) => (
            <li key={plantillaId}>
              <Link href={`/hoy/formulario/${plantillaId}`} className="-mx-2 flex flex-col gap-1.5 rounded-md px-2 py-1.5 transition-colors duration-150 hover:bg-canvas active:bg-sunken">
                <div className="flex items-center gap-3">
                  <Icono nombre={iconoSeguro(g.icono)} tamano={16} className="shrink-0 text-fg-secondary" />
                  <span className="min-w-0 flex-1 truncate text-subheadline-strong">{g.nombre}</span>
                  <span className="text-subheadline text-fg-secondary tabular-nums">
                    {g.hechas} de {g.total}
                  </span>
                  {g.fuera ? (
                    <EtiquetaEstado tono="alerta">{g.fuera} fuera de rango</EtiquetaEstado>
                  ) : g.vencidas ? (
                    <EtiquetaEstado tono="pendiente">{g.vencidas === 1 ? "1 atrasado" : `${g.vencidas} atrasados`}</EtiquetaEstado>
                  ) : g.hechas === g.total ? (
                    <EtiquetaEstado tono="ok">Completo</EtiquetaEstado>
                  ) : (
                    <EtiquetaEstado tono="ok">Al día</EtiquetaEstado>
                  )}
                  <Icono nombre="chevron-right" tamano={16} className="shrink-0 text-fg-tertiary" />
                </div>
                <Progreso valor={g.hechas} max={g.total} etiqueta={g.nombre} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Tarjeta>
  );
}
