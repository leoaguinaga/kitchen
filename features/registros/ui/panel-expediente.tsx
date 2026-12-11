"use client";

import { useState } from "react";
import { Boton, Casilla, Icono, cn } from "@/shared/ui";
import { generarExpedienteAction } from "../api/actions";
import type { ExpedienteDTO } from "../api/tipos";
import { diaConAnio, diaCorto } from "./formato";

type Formulario = { id: string; nombre: string; cantidad: number; fotos: number };

/**
 * W5 (panel) y M19 · Expediente PDF para inspección. El periodo es el de los filtros de la página; aquí se eligen
 * los formularios y se genera el PDF (lo arma el servidor con firmas, huellas y QR).
 */
export function PanelExpediente({
  desde,
  hasta,
  formularios,
  className,
  compartir,
  ayudaPeriodo = "Cámbialo con las fechas de arriba.",
  sinEncabezado,
}: {
  desde: string;
  hasta: string;
  formularios: readonly Formulario[];
  className?: string;
  /** Celular (M19): al terminar abre el menú de compartir (WhatsApp, correo) con el PDF. */
  compartir?: boolean;
  ayudaPeriodo?: string;
  /** M19 ya tiene el título de la pantalla. */
  sinEncabezado?: boolean;
}) {
  const [quitados, setQuitados] = useState<Set<string>>(new Set());
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState<ExpedienteDTO | null>(null);

  const elegidos = formularios.filter((f) => !quitados.has(f.id) && f.cantidad > 0);
  const registros = elegidos.reduce((s, f) => s + f.cantidad, 0);
  const fotos = elegidos.reduce((s, f) => s + f.fotos, 0);
  const paginas = Math.max(1, Math.ceil(registros / 2) + Math.ceil(fotos / 6));

  function alternar(id: string) {
    setListo(null);
    setQuitados((q) => {
      const n = new Set(q);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function generar() {
    setGenerando(true);
    setError(null);
    setListo(null);
    try {
      const todos = elegidos.length === formularios.filter((f) => f.cantidad > 0).length;
      const r = await generarExpedienteAction({ desde, hasta, plantillasIds: todos ? undefined : elegidos.map((f) => f.id) });
      if (r.ok) {
        setListo(r.data);
        if (!(compartir && (await compartirPdf(r.data)))) window.open(r.data.urlDescarga, "_blank", "noopener");
      } else setError(r.mensaje);
    } catch {
      setError("No hay conexión. Inténtalo de nuevo.");
    }
    setGenerando(false);
  }

  return (
    <section aria-labelledby="exp-titulo" className={cn("flex flex-col gap-4 rounded-lg bg-surface p-5", className)}>
      <div className={cn("flex flex-col gap-1", sinEncabezado && "sr-only")}>
        <h2 id="exp-titulo" className="flex items-center gap-2 text-headline">
          <Icono nombre="file" tamano={20} />
          Expediente para inspección
        </h2>
        <p className="text-footnote text-fg-secondary">PDF con formato de registro en papel, listo para la municipalidad, DIGESA o el auditor.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-subheadline-strong">Periodo</p>
        <p className="flex h-11 items-center rounded-md bg-sunken px-3.5 text-body tabular-nums">
          {desde === hasta ? diaConAnio(`${desde}T12:00:00Z`) : `${diaCorto(`${desde}T12:00:00Z`)} – ${diaConAnio(`${hasta}T12:00:00Z`)}`}
        </p>
        <p className="px-1 text-caption text-fg-tertiary">{ayudaPeriodo}</p>
      </div>

      <fieldset className="flex flex-col">
        <legend className="mb-1 text-subheadline-strong">Formularios</legend>
        {formularios.map((f) => (
          <div key={f.id} className="flex items-center justify-between gap-3">
            <Casilla id={`exp-${f.id}`} checked={!quitados.has(f.id) && f.cantidad > 0} disabled={f.cantidad === 0} onChange={() => alternar(f.id)}>
              <span className={cn("text-body", f.cantidad === 0 && "text-fg-tertiary")}>{f.nombre}</span>
            </Casilla>
            <span className="text-subheadline text-fg-secondary tabular-nums">{f.cantidad}</span>
          </div>
        ))}
      </fieldset>

      <p className="flex items-start gap-2 rounded-md bg-sunken p-3 text-footnote">
        <Icono nombre="clipboard" tamano={16} className="mt-px shrink-0 text-fg-secondary" />
        {registros === 0 ? "No hay registros firmados en este periodo." : `${registros} ${registros === 1 ? "registro" : "registros"} · ${fotos} ${fotos === 1 ? "foto" : "fotos"} · unas ${paginas} ${paginas === 1 ? "página" : "páginas"}`}
      </p>

      {error ? (
        <p role="alert" className="text-footnote text-danger">
          {error}
        </p>
      ) : null}

      {listo ? (
        <Boton href={listo.urlDescarga} estilo="tintado" completo icono="download">
          Descargar PDF ({listo.totalRegistros} registros)
        </Boton>
      ) : (
        <Boton completo disabled={registros === 0 || generando} onClick={generar}>
          {generando ? "Generando PDF…" : compartir ? "Generar y compartir" : "Generar PDF"}
        </Boton>
      )}
      <p className="flex gap-2 text-caption text-fg-secondary">
        <Icono nombre="lock" tamano={13} className="mt-px shrink-0" />
        Cada registro lleva firmante, fecha y hora, huella SHA-256 y un QR para verificarlo.
      </p>
    </section>
  );
}

/** Comparte el PDF con el menú del celular. Devuelve false si el navegador no puede (entonces se abre en otra pestaña). */
async function compartirPdf(exp: ExpedienteDTO): Promise<boolean> {
  try {
    const blob = await (await fetch(exp.urlDescarga)).blob();
    const archivo = new File([blob], `expediente-${exp.rangoDesde}-${exp.rangoHasta}.pdf`, { type: "application/pdf" });
    if (!navigator.canShare?.({ files: [archivo] })) return false;
    await navigator.share({ files: [archivo], title: "Expediente de inocuidad" });
    return true;
  } catch {
    return false;
  }
}
