"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Boton, CampoCombo, CampoSeleccion, CampoSuelto, Interruptor, PanelLateral, cn } from "@/shared/ui";
import { registrarIngresoAction } from "../api/actions";
import type { UnidadInsumo } from "../api/tipos";
import { aBase, decimal, presentacion, soles } from "./formato";

export type InsumoIngreso = { id: string; nombre: string; unidad: UnidadInsumo; ultimoPrecioPresentacion: number | null };

/**
 * W13 · Registrar ingreso desde la web: compras que llegan sin control en planta. La materia prima que pasa por
 * producción la registra el operario en el celular con su control sanitario (M5).
 */
export function RegistrarIngreso({
  insumos,
  proveedores,
  insumoInicial,
  estilo = "relleno",
}: {
  insumos: InsumoIngreso[];
  proveedores: string[];
  insumoInicial?: string;
  estilo?: "relleno" | "gris";
}) {
  const id = useId();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [enviando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const vacio = { proveedor: "", comprobante: "", insumoId: insumoInicial ?? "", lote: "", vence: "", cantidad: "", precio: "", pendiente: false };
  const [f, setF] = useState(vacio);
  const poner = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const insumo = insumos.find((i) => i.id === f.insumoId) ?? null;
  const unidad = insumo ? presentacion(insumo.unidad) : "kg";
  const cant = decimal(f.cantidad);
  const precio = decimal(f.precio);
  const total = cant && precio !== null && !f.pendiente ? Math.round(cant * precio * 100) / 100 : null;
  const anterior = insumo?.ultimoPrecioPresentacion ?? null;
  const variacion = anterior && precio && !f.pendiente ? Math.round(((precio - anterior) / anterior) * 100) : null;
  const listo = Boolean(insumo && f.lote.trim() && cant && cant > 0 && f.proveedor.trim() && (f.pendiente || (precio !== null && precio >= 0)));

  function enviar() {
    if (!insumo || !listo) return;
    setError(null);
    iniciar(async () => {
      const r = await registrarIngresoAction({
        insumoId: insumo.id,
        codigoLote: f.lote.trim().toUpperCase(),
        cantidad: aBase(f.cantidad, insumo.unidad) ?? 0,
        fechaVencimiento: f.vence || undefined,
        proveedorNombre: f.proveedor.trim(),
        comprobante: f.comprobante.trim() || undefined,
        precioTotal: f.pendiente ? undefined : (total ?? undefined),
        precioPendiente: f.pendiente || undefined,
      });
      if (!r.ok) return setError(r.mensaje);
      setAbierto(false);
      setF(vacio);
      router.refresh();
    });
  }

  return (
    <>
      <Boton tamano="mediano" estilo={estilo} onClick={() => setAbierto(true)}>
        Registrar ingreso
      </Boton>
      <PanelLateral
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        titulo="Registrar ingreso"
        descripcion="Para compras que llegan sin control en planta. Si llega materia prima a producción, el operario la registra en el celular con su control sanitario."
        pie={
          <>
            <Boton estilo="gris" onClick={() => setAbierto(false)}>
              Cancelar
            </Boton>
            <Boton disabled={!listo || enviando} onClick={enviar}>
              {enviando ? "Registrando…" : "Registrar ingreso"}
            </Boton>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <CampoCombo sobre="hundido" etiqueta="Proveedor" id={`${id}-p`} opciones={proveedores} valor={f.proveedor} onCambiar={(v) => poner("proveedor", v)} placeholder="Buscar o crear" textoNuevo="Nuevo proveedor" maxLength={120} />
          <CampoSuelto sobre="hundido" etiqueta="Comprobante" id={`${id}-c`} value={f.comprobante} onChange={(e) => poner("comprobante", e.target.value)} placeholder="Opcional" />
          <div className="col-span-2">
            <CampoSeleccion
              sobre="hundido"
              etiqueta="Insumo"
              id={`${id}-i`}
              value={f.insumoId}
              onChange={(e) => poner("insumoId", e.target.value)}
              opciones={[{ valor: "", etiqueta: "Elegir insumo" }, ...insumos.map((i) => ({ valor: i.id, etiqueta: i.nombre }))]}
            />
          </div>
          <CampoSuelto sobre="hundido" etiqueta="Lote del proveedor" id={`${id}-l`} value={f.lote} onChange={(e) => poner("lote", e.target.value)} />
          <CampoSuelto sobre="hundido" etiqueta="Vence" id={`${id}-v`} type="date" value={f.vence} onChange={(e) => poner("vence", e.target.value)} />
          <CampoSuelto
            sobre="hundido"
            etiqueta="Cantidad"
            id={`${id}-q`}
            inputMode="decimal"
            value={f.cantidad}
            onChange={(e) => poner("cantidad", e.target.value)}
            accesorio={<span className="text-body text-fg-secondary">{unidad}</span>}
          />
          <CampoSuelto
            sobre="hundido"
            etiqueta="Precio unitario"
            id={`${id}-u`}
            inputMode="decimal"
            disabled={f.pendiente}
            value={f.pendiente ? "" : f.precio}
            onChange={(e) => poner("precio", e.target.value)}
            accesorio={<span className="text-body whitespace-nowrap text-fg-secondary">S/ por {unidad}</span>}
          />
        </div>

        <div className="flex items-start gap-4">
          <div className="flex-1">
            <p className="text-subheadline-strong">Precio pendiente</p>
            <p className="text-footnote text-fg-secondary">Úsalo si aún no tienes la factura. El lote queda en la lista de precios pendientes.</p>
          </div>
          <div className="pt-1">
            <Interruptor id={`${id}-s`} etiqueta="" aria-label="Precio pendiente" checked={f.pendiente} onChange={(e) => poner("pendiente", e.target.checked)} />
          </div>
        </div>

        <dl className="flex flex-col gap-2 rounded-lg bg-sunken p-4 text-subheadline">
          <div className="flex justify-between gap-3">
            <dt className="text-fg-secondary">Total</dt>
            <dd className="text-headline tabular-nums">{f.pendiente ? "Pendiente" : total !== null ? soles(total) : "—"}</dd>
          </div>
          {anterior ? (
            <div className="flex justify-between gap-3">
              <dt className="text-fg-secondary">Frente al último ingreso ({soles(anterior)})</dt>
              <dd className={cn("font-semibold tabular-nums", variacion === null ? "text-fg-tertiary" : variacion > 0 ? "text-warn" : "text-ok")}>
                {variacion === null ? "—" : `${variacion > 0 ? "+" : variacion < 0 ? "−" : ""}${Math.abs(variacion)} %`}
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-3">
            <dt className="text-fg-secondary">Se crea el lote</dt>
            <dd className="font-semibold">{f.lote.trim() ? f.lote.trim().toUpperCase() : "—"}</dd>
          </div>
        </dl>
        {error ? (
          <p role="alert" className="text-footnote text-danger">
            {error}
          </p>
        ) : null}
      </PanelLateral>
    </>
  );
}
