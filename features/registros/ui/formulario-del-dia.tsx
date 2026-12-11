import Link from "next/link";
import { EtiquetaEstado, Icono, Lista, Progreso, SeccionLista, TituloGrande, iconoSeguro } from "@/shared/ui";
import type { RegistroResumenDTO, TareaHoyDTO } from "../api/tipos";
import { CeldaTareaHoy, horaLima } from "./celda-tarea-hoy";
import { fechaLarga, hora, resultadoRegistro } from "./formato";
import { urlRegistros } from "./url-registros";

type Props = {
  plantillaId: string;
  fecha: string;
  /** Tareas de hoy de este formulario. */
  tareas: readonly TareaHoyDTO[];
  /** Registros firmados hoy de este formulario (con quién y a qué hora). */
  firmados: readonly RegistroResumenDTO[];
};

/**
 * Un formulario en el día, para dueño y supervisor: lo que falta (y llenarlo ahí mismo), lo atrasado y lo firmado.
 * Se entra desde «Por formulario» del Resumen.
 */
export function FormularioDelDia({ plantillaId, fecha, tareas, firmados }: Props) {
  const ahora = horaLima();
  const primera = tareas[0];
  const nombre = primera?.plantillaNombre ?? firmados[0]?.plantillaNombre ?? "Formulario";
  const vencidas = tareas.filter((t) => t.estado === "VENCIDA");
  const pendientes = tareas.filter((t) => t.estado === "PENDIENTE");
  const ahoraMismo = pendientes.filter((t) => t.horaProgramada <= ahora);
  const masTarde = pendientes.filter((t) => t.horaProgramada > ahora);
  const hechas = tareas.filter((t) => t.estado === "HECHA");
  const fuera = firmados.filter((r) => r.fueraDeRango).length;
  const siguiente = [...ahoraMismo, ...masTarde][0];
  // Un registro firmado hoy que no es de un turno de hoy: un atrasado de otro día que se firmó tarde.
  const deHoy = new Set(tareas.map((t) => t.registroId).filter(Boolean));

  return (
    <main className="flex flex-col gap-6 pb-8">
      <TituloGrande antetitulo={fechaLarga(fecha)} titulo={nombre} />

      <div className="flex flex-col gap-6 px-4 lg:px-0">
        <section aria-label="Avance de hoy" className="flex flex-col gap-3 rounded-lg bg-surface p-4">
          <div className="flex items-center gap-3">
            {primera ? (
              <span className="flex size-[34px] shrink-0 items-center justify-center rounded-[9px] bg-brand-soft text-brand">
                <Icono nombre={iconoSeguro(primera.icono)} tamano={18} />
              </span>
            ) : null}
            <p className="min-w-0 flex-1 text-subheadline text-fg-secondary tabular-nums">
              <span className="text-title-2 text-fg">{hechas.length}</span> de {tareas.length} firmados
            </p>
            {fuera ? <EtiquetaEstado tono="alerta">{fuera} fuera de rango</EtiquetaEstado> : null}
            {vencidas.length ? <EtiquetaEstado tono="pendiente">{vencidas.length === 1 ? "1 atrasado" : `${vencidas.length} atrasados`}</EtiquetaEstado> : null}
          </div>
          <Progreso valor={hechas.length} max={Math.max(tareas.length, 1)} etiqueta={`Avance de ${nombre}`} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-footnote">
            {tareas.length > 0 && hechas.length === tareas.length ? (
              <span className="flex items-center gap-1.5 text-ok">
                <Icono nombre="check" tamano={14} />
                Todo firmado por hoy.
              </span>
            ) : siguiente ? (
              <span className="flex items-center gap-1.5 text-fg-secondary">
                <Icono nombre="clock" tamano={14} />
                Siguiente: {siguiente.titulo} a las {siguiente.horaProgramada}
              </span>
            ) : (
              <span />
            )}
            <Link href={urlRegistros({ plantilla: plantillaId })} className="text-subheadline text-brand">
              Ver historial
            </Link>
          </div>
        </section>

        {tareas.length === 0 ? (
          <p className="rounded-lg bg-surface p-4 text-subheadline text-fg-secondary">Este formulario no tiene registros programados hoy.</p>
        ) : null}

        <Grupo titulo="Atrasado" tareas={vencidas} plantillaId={plantillaId} />
        <Grupo titulo="Por llenar ahora" tareas={ahoraMismo} plantillaId={plantillaId} />
        <Grupo titulo="Más tarde" tareas={masTarde} plantillaId={plantillaId} />

        {firmados.length > 0 ? (
          <SeccionLista titulo="Firmados hoy" accesorio={firmados.length}>
            <Lista>
              {firmados.map((r) => {
                const res = resultadoRegistro(r);
                return (
                  <Link
                    key={r.id}
                    href={`/registros/${r.id}`}
                    className="relative flex min-h-[60px] items-center gap-3 py-2.5 pr-3.5 pl-4 transition-colors duration-150 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-line hover:bg-canvas active:bg-sunken"
                  >
                    <span className="w-11 shrink-0 text-subheadline text-fg-secondary tabular-nums">{hora(r.firmadoEn)}</span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-body">{r.titulo}</span>
                      <span className="truncate text-footnote text-fg-secondary">
                        {r.firmanteNombre}
                        {r.cantidadEvidencias ? ` · ${r.cantidadEvidencias} ${r.cantidadEvidencias === 1 ? "foto" : "fotos"}` : ""}
                        {deHoy.has(r.id) ? "" : " · turno anterior"}
                      </span>
                    </span>
                    <EtiquetaEstado tono={res.tono}>{res.texto}</EtiquetaEstado>
                    <Icono nombre="chevron-right" tamano={16} className="shrink-0 text-fg-tertiary" />
                  </Link>
                );
              })}
            </Lista>
          </SeccionLista>
        ) : hechas.length > 0 ? (
          <SeccionLista titulo="Firmados hoy" accesorio={hechas.length}>
            <Lista>
              {hechas.map((t) => (
                <CeldaTareaHoy key={t.id} tarea={t} />
              ))}
            </Lista>
          </SeccionLista>
        ) : null}
      </div>
    </main>
  );
}

function Grupo({ titulo, tareas, plantillaId }: { titulo: string; tareas: TareaHoyDTO[]; plantillaId: string }) {
  if (tareas.length === 0) return null;
  return (
    <SeccionLista titulo={titulo} accesorio={tareas.length}>
      <Lista>
        {tareas.map((t) => (
          <CeldaTareaHoy key={t.id} tarea={t} volverA={plantillaId} />
        ))}
      </Lista>
    </SeccionLista>
  );
}
