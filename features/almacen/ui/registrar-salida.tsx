"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Aviso, BarraInferior, Boton, ControlSegmentado, Icono, Lista, SeccionLista, cn } from "@/shared/ui";
import { registrarSalidaAction } from "../api/actions";
import type { LoteDTO, ResultadoSalidaFefoDTO, UnidadInsumo } from "../api/tipos";
import { aBase, cantidad, diaSemana, MOTIVOS_SALIDA, planFefo, presentacion } from "./formato";

export type InsumoSalida = { id: string; nombre: string; unidad: UnidadInsumo; stockActual: number; stockMinimo: number; lotesActivos: number };

/**
 * M22 · Registrar salida. Se elige el insumo y cuánto sale; la vista previa muestra de qué lotes se descuenta (FEFO).
 * El reparto real lo hace el servidor con el mismo criterio.
 */
export function RegistrarSalida({ insumos, insumoId, lotes, quien }: { insumos: InsumoSalida[]; insumoId: string | null; lotes: readonly LoteDTO[]; quien: string }) {
  const id = useId();
  const router = useRouter();
  const [motivo, setMotivo] = useState<(typeof MOTIVOS_SALIDA)[number]>("Producción");
  const [texto, setTexto] = useState("");
  const [referencia, setReferencia] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<ResultadoSalidaFefoDTO | null>(null);
  const [enviando, iniciar] = useTransition();
  const [cambiando, iniciarCambio] = useTransition();

  const insumo = insumos.find((i) => i.id === insumoId) ?? null;
  const base = insumo ? aBase(texto, insumo.unidad) : null;
  const { plan, falta } = planFefo(lotes, base ?? 0);
  const queda = insumo && base ? insumo.stockActual - base : null;
  const listo = Boolean(insumo && base && base > 0 && falta === 0);

  function elegir(nuevo: string) {
    setTexto("");
    setError(null);
    iniciarCambio(() => router.replace(nuevo ? `/almacen/salida?insumo=${encodeURIComponent(nuevo)}` : "/almacen/salida", { scroll: false }));
  }

  function enviar() {
    if (!insumo || !base) return;
    setError(null);
    iniciar(async () => {
      const r = await registrarSalidaAction({ insumoId: insumo.id, cantidad: base, motivo, referencia: referencia.trim() || undefined });
      if (!r.ok) return setError(r.mensaje);
      setHecho(r.data);
      window.scrollTo({ top: 0 });
    });
  }

  if (hecho && insumo) {
    return (
      <div className="flex flex-col items-center gap-5 px-4 pt-8 pb-44 text-center lg:px-0">
        <span className="flex size-16 animate-aparecer items-center justify-center rounded-full bg-ok text-on-brand">
          <Icono nombre="check" tamano={34} />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-title-1">Salida registrada</h1>
          <p className="text-subheadline text-fg-secondary">
            {cantidad(hecho.cantidadConsumida, insumo.unidad)} de {insumo.nombre} · {motivo}
          </p>
        </div>
        <Lista className="w-full text-left">
          {hecho.consumos.map((c) => (
            <div key={c.loteId} className="relative flex min-h-[52px] items-center justify-between gap-3 px-4 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-line">
              <span className="text-body">Lote {c.codigoLote}</span>
              <span className="text-body tabular-nums">{cantidad(c.cantidadConsumida, insumo.unidad)}</span>
            </div>
          ))}
        </Lista>
        <BarraInferior>
          <Boton
            completo
            onClick={() => {
              router.replace("/almacen");
              router.refresh();
            }}
          >
            Volver a Almacén
          </Boton>
          <Boton
            completo
            estilo="simple"
            onClick={() => {
              setHecho(null);
              setTexto("");
              setReferencia("");
              router.refresh();
            }}
          >
            Registrar otra salida
          </Boton>
        </BarraInferior>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-5 px-4 pb-44 lg:px-0">
        <h1 className="pt-1 text-large-title">Registrar salida</h1>
        <ControlSegmentado
          etiqueta="Motivo"
          opciones={MOTIVOS_SALIDA.map((m) => ({ valor: m, etiqueta: m }))}
          valor={motivo}
          onCambiar={setMotivo}
          sobre="hundido"
        />
        <Lista>
          <label htmlFor={`${id}-i`} className="relative flex min-h-[52px] items-center gap-3 py-2 pr-3 pl-4">
            <span className="shrink-0 text-body">Insumo</span>
            <span className="flex min-w-0 flex-1 items-center justify-end gap-1 text-body text-fg-secondary">
              <select
                id={`${id}-i`}
                value={insumoId ?? ""}
                onChange={(e) => elegir(e.target.value)}
                className="min-w-0 flex-1 appearance-none truncate bg-transparent text-right outline-none"
                style={{ textAlignLast: "right" }}
              >
                <option value="" disabled>
                  Elegir
                </option>
                {insumos.map((i) => (
                  <option key={i.id} value={i.id} disabled={i.stockActual <= 0}>
                    {i.nombre}
                    {i.stockActual <= 0 ? " (sin stock)" : ""}
                  </option>
                ))}
              </select>
              <Icono nombre="chevron-right" tamano={16} className="shrink-0 text-fg-tertiary" />
            </span>
          </label>
        </Lista>

        {insumo ? (
          <div className={cn("flex flex-col gap-5 transition-opacity duration-150", cambiando && "opacity-50")}>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-c`} className="px-1 text-subheadline-strong text-fg-secondary">
                Cantidad
              </label>
              <div className={cn("flex h-[52px] items-center gap-2 rounded-md border bg-surface px-4 focus-within:border-brand", falta > 0 ? "border-danger" : "border-transparent")}>
                <input
                  id={`${id}-c`}
                  inputMode="decimal"
                  autoFocus
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  placeholder="0"
                  className="min-w-0 flex-1 bg-transparent text-body tabular-nums outline-none placeholder:text-fg-tertiary"
                />
                <span className="text-body text-fg-secondary">{presentacion(insumo.unidad)}</span>
              </div>
              <p className={cn("px-1 text-footnote", falta > 0 ? "text-danger" : "text-fg-secondary")}>
                {falta > 0
                  ? `Solo hay ${cantidad(insumo.stockActual, insumo.unidad)}. Faltan ${cantidad(falta, insumo.unidad)}.`
                  : `Hay ${cantidad(insumo.stockActual, insumo.unidad)} en ${insumo.lotesActivos} ${insumo.lotesActivos === 1 ? "lote" : "lotes"}.`}
              </p>
            </div>

            {plan.length > 0 ? (
              <SeccionLista titulo="Se descuenta así">
                <p className="-mt-1 px-4 pb-2 text-footnote text-fg-secondary">Primero lo que vence antes (FEFO).</p>
                <Lista>
                  {plan.map(({ lote, toma, queda }) => (
                    <div key={lote.id} className="relative flex min-h-[60px] items-center justify-between gap-3 px-4 py-2 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-line">
                      <div className="min-w-0">
                        <p className="text-body">Lote {lote.codigoLote}</p>
                        <p className="text-footnote text-fg-secondary">
                          {lote.fechaVencimiento ? `Vence el ${diaSemana(lote.fechaVencimiento)}` : "Sin vencimiento"} ·{" "}
                          {queda === 0 ? "se agota" : `quedan ${cantidad(queda, insumo.unidad)}`}
                        </p>
                      </div>
                      <span className="text-body tabular-nums">{cantidad(toma, insumo.unidad)}</span>
                    </div>
                  ))}
                </Lista>
              </SeccionLista>
            ) : null}

            {motivo !== "Producción" ? (
              <Lista>
                <label htmlFor={`${id}-r`} className="flex min-h-[52px] items-center justify-between gap-3 px-4">
                  <span className="shrink-0 text-body">Detalle</span>
                  <input
                    id={`${id}-r`}
                    value={referencia}
                    onChange={(e) => setReferencia(e.target.value)}
                    placeholder={motivo === "Merma" ? "Saco roto al descargar" : "Opcional"}
                    className="min-w-0 flex-1 bg-transparent text-right text-body text-fg-secondary outline-none placeholder:text-fg-tertiary"
                  />
                </label>
              </Lista>
            ) : null}

            {queda !== null && falta === 0 && queda < insumo.stockMinimo ? (
              <Aviso tono="alerta" icono="bell" titulo={`Quedará en ${cantidad(queda, insumo.unidad)} (mínimo ${cantidad(insumo.stockMinimo, insumo.unidad)})`}>
                Se avisa al dueño para comprar.
              </Aviso>
            ) : null}
            {error ? (
              <p role="alert" className="text-footnote text-danger">
                {error}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <BarraInferior>
        <p className="flex items-center justify-center gap-1.5 text-footnote text-fg-secondary">
          <Icono nombre="pen" tamano={14} />
          Quedará a tu nombre: {quien}
        </p>
        <Boton completo estilo={listo ? "relleno" : "gris"} disabled={!listo || enviando} onClick={enviar}>
          {enviando ? "Registrando…" : "Registrar salida"}
        </Boton>
      </BarraInferior>
    </>
  );
}
