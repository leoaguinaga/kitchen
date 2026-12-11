"use client";

import { useId } from "react";
import { CampoCombo, Icono, Interruptor, Lista, SeccionLista, cn } from "@/shared/ui";

/** Lo que la recepción necesita saber de cada insumo (sale de `listarInsumos` de almacén). */
export type InsumoRecepcion = {
  id: string;
  nombre: string;
  unidad: "g" | "ml" | "u";
  unidadPresentacion: "kg" | "L" | "u";
  /** Último precio de ingreso por kg / L / u. */
  ultimoPrecioPresentacion: number | null;
};

export type DatosRecepcion = {
  insumos: InsumoRecepcion[];
  /** Nombres de proveedores ya registrados (para sugerir; uno nuevo se crea al firmar). */
  proveedores: string[];
};

/** Campos de la plantilla de recepción que este bloque reemplaza por controles de almacén. */
export const CLAVES_RECEPCION = ["proveedor", "insumo", "lote", "fecha_vencimiento"] as const;

/** Claves internas que se guardan junto a las respuestas (y en el borrador) pero no van al registro. */
const K = { insumoId: "_insumoId", cantidad: "_cantidad", precio: "_precioUnitario", sinPrecio: "_sinPrecio" } as const;

type Respuestas = Record<string, unknown>;

const factor = (u: InsumoRecepcion["unidad"]) => (u === "u" ? 1 : 1000);
const texto = (v: unknown) => (typeof v === "string" ? v : "");
const decimal = (v: unknown) => {
  const n = Number(texto(v).replace(",", "."));
  return texto(v).trim() && Number.isFinite(n) ? n : null;
};
export const soles = (n: number) => `S/ ${n.toFixed(2).replace(".", ",")}`;

/** Lo que falta para firmar y el ingreso que se registra en almacén al terminar. */
export function evaluarRecepcion(r: Respuestas, datos: DatosRecepcion) {
  const insumo = datos.insumos.find((i) => i.id === r[K.insumoId]) ?? null;
  const cantidad = decimal(r[K.cantidad]);
  const precio = decimal(r[K.precio]);
  const sinPrecio = r[K.sinPrecio] === true;
  const faltan: string[] = [];
  if (!texto(r.proveedor).trim()) faltan.push("Proveedor");
  if (!insumo) faltan.push("Insumo");
  if (!texto(r.lote).trim()) faltan.push("Lote del proveedor");
  if (!texto(r.fecha_vencimiento)) faltan.push("Vence");
  if (!cantidad || cantidad <= 0) faltan.push("Cantidad");
  if (!sinPrecio && (precio === null || precio < 0)) faltan.push("Precio unitario");

  const total = cantidad && precio !== null && !sinPrecio ? Math.round(cantidad * precio * 100) / 100 : null;
  const ingreso =
    insumo && cantidad && faltan.length === 0
      ? {
          insumoId: insumo.id,
          codigoLote: texto(r.lote).trim(),
          cantidad: Math.round(cantidad * factor(insumo.unidad)),
          fechaVencimiento: texto(r.fecha_vencimiento) || undefined,
          proveedorNombre: texto(r.proveedor).trim(),
          precioTotal: sinPrecio ? undefined : (total ?? undefined),
          precioPendiente: sinPrecio || undefined,
        }
      : null;
  return { insumo, cantidad, precio, sinPrecio, total, faltan, ingreso };
}

/**
 * M5 · Recepción con precio. Reemplaza los campos de texto de la plantilla (proveedor, insumo, lote, vence) por
 * controles de almacén y agrega cantidad y precio. Al firmar, el registro guarda los mismos datos de siempre y
 * almacén crea el lote ligado a este registro.
 */
export function BloqueRecepcion({ respuestas, onCambio, datos }: { respuestas: Respuestas; onCambio: (clave: string, v: unknown) => void; datos: DatosRecepcion }) {
  const id = useId();
  const { insumo, precio, sinPrecio, total } = evaluarRecepcion(respuestas, datos);
  const unidad = insumo?.unidadPresentacion ?? "kg";
  const anterior = insumo?.ultimoPrecioPresentacion ?? null;
  const variacion = anterior && precio !== null && !sinPrecio && precio > 0 ? Math.round(((precio - anterior) / anterior) * 100) : null;

  const fila = "relative flex min-h-[52px] items-center justify-between gap-3 px-4 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-line";
  const entrada = "min-w-0 flex-1 bg-transparent text-right text-body text-fg-secondary outline-none placeholder:text-fg-tertiary";

  return (
    <>
      <SeccionLista titulo="Insumo">
        <Lista>
          <CampoCombo variante="celda" etiqueta="Proveedor" id={`${id}-prov`} opciones={datos.proveedores} valor={texto(respuestas.proveedor)} onCambiar={(v) => onCambio("proveedor", v)} placeholder="Obligatorio" textoNuevo="Nuevo proveedor" maxLength={120} />
          <label htmlFor={`${id}-ins`} className={fila}>
            <span className="shrink-0 text-body">Insumo</span>
            <span className="flex min-w-0 flex-1 items-center justify-end gap-1 text-body text-fg-secondary">
              <select
                id={`${id}-ins`}
                value={texto(respuestas[K.insumoId])}
                onChange={(e) => {
                  onCambio(K.insumoId, e.target.value);
                  onCambio("insumo", datos.insumos.find((i) => i.id === e.target.value)?.nombre ?? "");
                }}
                className="min-w-0 flex-1 appearance-none truncate bg-transparent text-right outline-none"
                style={{ textAlignLast: "right" }}
              >
                <option value="" disabled>
                  Elegir
                </option>
                {datos.insumos.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nombre}
                  </option>
                ))}
              </select>
              <Icono nombre="chevron-right" tamano={16} className="shrink-0 text-fg-tertiary" />
            </span>
          </label>
          <label htmlFor={`${id}-lote`} className={fila}>
            <span className="shrink-0 text-body">Lote del proveedor</span>
            <input id={`${id}-lote`} value={texto(respuestas.lote)} onChange={(e) => onCambio("lote", e.target.value)} placeholder="Obligatorio" autoCapitalize="characters" className={cn(entrada, "uppercase placeholder:normal-case")} />
          </label>
          <label htmlFor={`${id}-vence`} className={fila}>
            <span className="shrink-0 text-body">Vence</span>
            <input id={`${id}-vence`} type="date" value={texto(respuestas.fecha_vencimiento)} onChange={(e) => onCambio("fecha_vencimiento", e.target.value)} className="bg-transparent text-right text-body text-fg-secondary outline-none" />
          </label>
        </Lista>
        {datos.insumos.length === 0 ? <p className="px-4 pt-1.5 text-footnote text-danger">No hay insumos activos. El dueño los crea en Almacén.</p> : null}
      </SeccionLista>

      <SeccionLista titulo="Cantidad y precio">
        <Lista>
          <label htmlFor={`${id}-cant`} className={fila}>
            <span className="shrink-0 text-body">Cantidad</span>
            <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
              <input id={`${id}-cant`} inputMode="decimal" value={texto(respuestas[K.cantidad])} onChange={(e) => onCambio(K.cantidad, e.target.value)} placeholder="0" className={cn(entrada, "tabular-nums")} />
              <span className="text-body text-fg-secondary">{unidad}</span>
            </span>
          </label>
          <label htmlFor={`${id}-precio`} className={cn(fila, sinPrecio && "opacity-40")}>
            <span className="shrink-0 text-body">Precio unitario</span>
            <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5 text-body text-fg-secondary">
              <input
                id={`${id}-precio`}
                inputMode="decimal"
                disabled={sinPrecio}
                value={sinPrecio ? "" : texto(respuestas[K.precio])}
                onChange={(e) => onCambio(K.precio, e.target.value)}
                placeholder="0,00"
                className={cn(entrada, "tabular-nums")}
              />
              <span className="whitespace-nowrap">S/ por {unidad}</span>
            </span>
          </label>
          <div className={fila}>
            <span className="text-body">Total</span>
            <span className="text-headline tabular-nums">{sinPrecio ? "Pendiente" : total !== null ? soles(total) : "—"}</span>
          </div>
          <div className={cn(fila, "py-1.5")}>
            <div className="flex-1">
              <Interruptor id={`${id}-sin`} etiqueta="No tengo el precio" checked={sinPrecio} onChange={(e) => onCambio(K.sinPrecio, e.target.checked)} />
              <p className="-mt-2 pb-1 text-footnote text-fg-secondary">Lo completa administración con la factura</p>
            </div>
          </div>
        </Lista>
        {variacion !== null && anterior ? (
          <p className={cn("flex items-center gap-1.5 px-4 pt-1.5 text-footnote", variacion > 0 ? "text-warn" : "text-ok")}>
            <Icono nombre={variacion > 0 ? "trending-up" : variacion < 0 ? "trending-down" : "check"} tamano={14} />
            {variacion === 0 ? "Igual" : `${variacion > 0 ? "Subió" : "Bajó"} ${Math.abs(variacion)} %`} frente al último ingreso ({soles(anterior)} / {unidad})
          </p>
        ) : null}
      </SeccionLista>
    </>
  );
}
