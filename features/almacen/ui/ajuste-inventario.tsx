"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Aviso, Boton, CampoCombo, CampoSeleccion, CampoSuelto, Dialogo, cn } from "@/shared/ui";
import { resolverAjusteInventarioAction, solicitarAjusteInventarioAction } from "../api/actions";
import type { AjusteInventarioDTO, UnidadInsumo } from "../api/tipos";
import { aBase, cantidad, presentacion, soles, unDecimal } from "./formato";

export type InsumoAjuste = { id: string; nombre: string; unidad: UnidadInsumo; stockActual: number; costoPromedioUnitario: number | null };

const MOTIVOS = ["Conteo físico semanal", "Merma por derrame al trasvasar", "Producto dañado", "Error en un registro anterior"];

/**
 * W16 · Ajuste de inventario: el stock contado frente al del sistema. Más de 5 % de diferencia queda pendiente
 * del visto bueno del dueño (si lo pide el dueño, se aplica directo). El ajuste es por insumo.
 */
export function AjusteInventario({ insumos, insumoInicial, esDueno, nombreDueno }: { insumos: InsumoAjuste[]; insumoInicial?: string; esDueno: boolean; nombreDueno?: string }) {
  const id = useId();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [insumoId, setInsumoId] = useState(insumoInicial ?? "");
  const [contado, setContado] = useState("");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const insumo = insumos.find((i) => i.id === insumoId) ?? null;
  const fisico = insumo ? aBase(contado, insumo.unidad) : null;
  const dif = insumo && fisico !== null ? fisico - insumo.stockActual : null;
  const pct = dif !== null && insumo ? (insumo.stockActual === 0 ? (dif === 0 ? 0 : 100) : (dif / insumo.stockActual) * 100) : null;
  const valor = dif !== null && insumo?.costoPromedioUnitario ? dif * insumo.costoPromedioUnitario : null;
  const pideVisto = pct !== null && Math.abs(pct) > 5 && !esDueno;
  const listo = Boolean(insumo && fisico !== null && dif !== 0 && motivo.trim().length >= 5);
  const signo = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "");

  function enviar() {
    if (!insumo || fisico === null) return;
    setError(null);
    iniciar(async () => {
      const r = await solicitarAjusteInventarioAction({ insumoId: insumo.id, stockFisicoContado: fisico, motivo: motivo.trim() });
      if (!r.ok) return setError(r.mensaje);
      setAbierto(false);
      setContado("");
      setMotivo("");
      setAviso(r.data.estado === "PENDIENTE" ? `Ajuste de ${insumo.nombre} enviado: queda pendiente del visto bueno.` : `Ajuste de ${insumo.nombre} aplicado.`);
      router.refresh();
    });
  }

  return (
    <>
      <Boton tamano="mediano" estilo="gris" onClick={() => setAbierto(true)}>
        Ajuste de inventario
      </Boton>
      {aviso ? (
        <p role="status" className="sr-only">
          {aviso}
        </p>
      ) : null}
      <Dialogo
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        titulo="Ajuste de inventario"
        subtitulo={insumo ? `${insumo.nombre} · conteo físico` : "Conteo físico"}
        pie={
          <>
            <Boton estilo="gris" onClick={() => setAbierto(false)}>
              Cancelar
            </Boton>
            <Boton disabled={!listo || enviando} onClick={enviar}>
              {enviando ? "Enviando…" : pideVisto ? "Enviar ajuste" : "Aplicar ajuste"}
            </Boton>
          </>
        }
      >
        {!insumoInicial ? (
          <CampoSeleccion
            sobre="hundido"
            etiqueta="Insumo"
            id={`${id}-i`}
            value={insumoId}
            onChange={(e) => setInsumoId(e.target.value)}
            opciones={[{ valor: "", etiqueta: "Elegir insumo" }, ...insumos.map((i) => ({ valor: i.id, etiqueta: i.nombre }))]}
          />
        ) : null}
        <div className="grid grid-cols-2 gap-3">
          <CampoSuelto
            sobre="hundido"
            etiqueta="En el sistema"
            id={`${id}-s`}
            readOnly
            tabIndex={-1}
            value={insumo ? cantidad(insumo.stockActual, insumo.unidad, false) : ""}
            accesorio={<span className="text-body text-fg-secondary">{insumo ? presentacion(insumo.unidad) : ""}</span>}
          />
          <CampoSuelto
            sobre="hundido"
            etiqueta="Contaste"
            id={`${id}-c`}
            inputMode="decimal"
            value={contado}
            onChange={(e) => setContado(e.target.value)}
            disabled={!insumo}
            accesorio={<span className="text-body text-fg-secondary">{insumo ? presentacion(insumo.unidad) : ""}</span>}
          />
        </div>
        {dif !== null && insumo ? (
          <dl className="flex flex-col gap-1.5 rounded-lg bg-sunken p-4 text-subheadline">
            <div className="flex justify-between gap-3">
              <dt className="text-fg-secondary">Diferencia</dt>
              <dd className={cn("font-semibold tabular-nums", dif < 0 ? "text-danger" : dif > 0 ? "text-ok" : "")}>
                {signo(dif)}
                {cantidad(Math.abs(dif), insumo.unidad)} ({signo(dif)}
                {unDecimal(Math.abs(pct ?? 0))} %)
              </dd>
            </div>
            {valor !== null ? (
              <div className="flex justify-between gap-3">
                <dt className="text-fg-secondary">Valor</dt>
                <dd className="font-semibold tabular-nums">
                  {signo(valor)}
                  {soles(Math.abs(valor))}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        <CampoCombo sobre="hundido" etiqueta="Motivo" id={`${id}-m`} opciones={MOTIVOS} valor={motivo} onCambiar={setMotivo} placeholder="Por qué no cuadra" permitirNuevo={false} maxLength={300} />
        {pideVisto ? (
          <Aviso tono="alerta" icono="shield-check" titulo="Requiere visto bueno del dueño">
            Los ajustes mayores a 5 % quedan pendientes hasta que {nombreDueno ?? "el dueño"} los apruebe. Todo queda en el kardex.
          </Aviso>
        ) : null}
        {error ? (
          <p role="alert" className="text-footnote text-danger">
            {error}
          </p>
        ) : null}
      </Dialogo>
    </>
  );
}

/** Ajustes pendientes del visto bueno (solo el dueño los resuelve). */
export function AjustesPendientes({ ajustes, puedeResolver }: { ajustes: AjusteInventarioDTO[]; puedeResolver: boolean }) {
  if (ajustes.length === 0) return null;
  return (
    <section className="flex flex-col gap-2" aria-label="Ajustes pendientes">
      <h2 className="px-4 text-title-3 lg:px-0">
        Ajustes por aprobar <span className="text-fg-tertiary">{ajustes.length}</span>
      </h2>
      <div className="flex flex-col gap-2 px-4 lg:px-0">
        {ajustes.map((a) => (
          <FilaAjuste key={a.id} ajuste={a} puedeResolver={puedeResolver} />
        ))}
      </div>
    </section>
  );
}

function FilaAjuste({ ajuste: a, puedeResolver }: { ajuste: AjusteInventarioDTO; puedeResolver: boolean }) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const resolver = (decision: "APROBADO" | "RECHAZADO") =>
    iniciar(async () => {
      const r = await resolverAjusteInventarioAction({ ajusteId: a.id, decision });
      if (!r.ok) return setError(r.mensaje);
      router.refresh();
    });
  const signo = a.diferencia < 0 ? "−" : "+";
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-surface p-4 lg:flex-row lg:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-headline">
          {a.insumoNombre}{" "}
          <span className={cn("tabular-nums", a.diferencia < 0 ? "text-danger" : "text-ok")}>
            {signo}
            {cantidad(Math.abs(a.diferencia), a.unidad)} ({signo}
            {unDecimal(Math.abs(a.porcentajeDiferencia))} %)
          </span>
        </p>
        <p className="text-subheadline text-fg-secondary">
          {a.motivo} · pidió {a.solicitadoPorNombre} · sistema {cantidad(a.stockSistema, a.unidad)}, contado {cantidad(a.stockFisico, a.unidad)}
        </p>
        {error ? <p className="text-footnote text-danger">{error}</p> : null}
      </div>
      {puedeResolver ? (
        <div className="flex gap-2">
          <Boton tamano="mediano" estilo="gris" disabled={enviando} onClick={() => resolver("RECHAZADO")}>
            Rechazar
          </Boton>
          <Boton tamano="mediano" disabled={enviando} onClick={() => resolver("APROBADO")}>
            Aprobar
          </Boton>
        </div>
      ) : (
        <span className="text-footnote text-fg-tertiary">Espera el visto bueno del dueño</span>
      )}
    </div>
  );
}
