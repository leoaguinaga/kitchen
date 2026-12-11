"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Aviso, Boton, cn } from "@/shared/ui";
import { completarPrecioLoteAction } from "../api/actions";
import type { LoteDTO } from "../api/tipos";
import { cantidad, decimal, diaHora, factor, presentacion, soles } from "./formato";

/**
 * W14 · Precios pendientes: lotes recibidos sin precio. Se escribe el precio por kg / L / u de cada uno y se guardan
 * todos juntos. Mientras falten, las recetas usan el último precio conocido y el costo se marca como estimado.
 */
export function PreciosPendientes({ lotes }: { lotes: LoteDTO[] }) {
  const router = useRouter();
  const [precios, setPrecios] = useState<Record<string, string>>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, iniciar] = useTransition();

  const totalDe = (l: LoteDTO) => {
    const p = decimal(precios[l.id] ?? "");
    return p !== null && p >= 0 ? Math.round((l.cantidadInicial / factor(l.unidad)) * p * 100) / 100 : null;
  };
  const listos = lotes.filter((l) => totalDe(l) !== null);

  function guardar() {
    setErrores({});
    iniciar(async () => {
      const fallos: Record<string, string> = {};
      for (const l of listos) {
        const r = await completarPrecioLoteAction({ loteId: l.id, precioTotal: totalDe(l)! });
        if (!r.ok) fallos[l.id] = r.mensaje;
      }
      setErrores(fallos);
      setPrecios((p) => Object.fromEntries(Object.entries(p).filter(([k]) => fallos[k])));
      router.refresh();
    });
  }

  const boton = (
    <Boton tamano="mediano" disabled={listos.length === 0 || enviando} onClick={guardar}>
      {enviando ? "Guardando…" : listos.length > 0 ? `Guardar ${listos.length} ${listos.length === 1 ? "precio" : "precios"}` : "Guardar precios"}
    </Boton>
  );

  if (lotes.length === 0) {
    return (
      <Aviso tono="ok" titulo="No hay precios pendientes">
        Todos los lotes recibidos tienen su precio. El costo de las recetas está al día.
      </Aviso>
    );
  }

  const entrada = (l: LoteDTO) => (
    <label className={cn("flex h-10 w-fit items-center gap-1 rounded-sm border bg-surface px-2.5 text-subheadline focus-within:border-brand", errores[l.id] ? "border-danger" : "border-line-strong")}>
      <span className="text-fg-secondary">S/</span>
      <input
        inputMode="decimal"
        aria-label={`Precio de ${l.insumoNombre}, lote ${l.codigoLote}, por ${presentacion(l.unidad)}`}
        value={precios[l.id] ?? ""}
        onChange={(e) => setPrecios((p) => ({ ...p, [l.id]: e.target.value }))}
        placeholder="0,00"
        className="w-16 min-w-0 bg-transparent tabular-nums outline-none placeholder:text-fg-tertiary"
      />
      <span className="whitespace-nowrap text-fg-secondary">por {presentacion(l.unidad) === "u" ? "unidad" : presentacion(l.unidad)}</span>
    </label>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <Aviso tono="alerta" titulo={`${lotes.length} ${lotes.length === 1 ? "lote se recibió" : "lotes se recibieron"} sin precio`} className="flex-1">
          Complétalos con la factura. Mientras falten, el costo de las recetas usa el último precio conocido y se marca como estimado.
        </Aviso>
        <div className="hidden lg:block">{boton}</div>
      </div>

      {/* Celular */}
      <ul className="flex flex-col gap-2 lg:hidden">
        {lotes.map((l) => (
          <li key={l.id} className="flex flex-col gap-3 rounded-lg bg-surface p-4">
            <div>
              <p className="text-headline">{l.insumoNombre}</p>
              <p className="text-subheadline text-fg-secondary">
                Lote {l.codigoLote} · {cantidad(l.cantidadInicial, l.unidad)} · {l.proveedorNombre ?? "Sin proveedor"} · {diaHora(l.creadoEn)}
              </p>
            </div>
            <div className="flex items-center justify-between gap-3">
              {entrada(l)}
              <span className="text-headline tabular-nums">{totalDe(l) !== null ? soles(totalDe(l)!) : "—"}</span>
            </div>
            {errores[l.id] ? <p className="text-footnote text-danger">{errores[l.id]}</p> : null}
          </li>
        ))}
      </ul>
      <div className="lg:hidden">{<div className="[&>button]:w-full">{boton}</div>}</div>

      {/* Web */}
      <div className="hidden overflow-hidden rounded-lg bg-surface lg:block">
        <table className="w-full text-left text-subheadline">
          <thead className="text-footnote text-fg-secondary">
            <tr className="border-b border-line">
              <th className="py-2.5 pl-4 font-normal">Recibido</th>
              <th className="font-normal">Insumo</th>
              <th className="font-normal">Lote</th>
              <th className="font-normal">Cantidad</th>
              <th className="font-normal">Proveedor</th>
              <th className="font-normal">Precio unitario</th>
              <th className="pr-4 text-right font-normal">Total</th>
            </tr>
          </thead>
          <tbody>
            {lotes.map((l) => (
              <tr key={l.id} className="border-b border-line last:border-0">
                <td className="py-3 pl-4 font-semibold whitespace-nowrap">{diaHora(l.creadoEn)}</td>
                <td>{l.insumoNombre}</td>
                <td className="tabular-nums">{l.codigoLote}</td>
                <td className="tabular-nums">{cantidad(l.cantidadInicial, l.unidad)}</td>
                <td>{l.proveedorNombre ?? "—"}</td>
                <td className="py-2">
                  {entrada(l)}
                  {errores[l.id] ? <p className="pt-1 text-footnote text-danger">{errores[l.id]}</p> : null}
                </td>
                <td className="pr-4 text-right tabular-nums">{totalDe(l) !== null ? soles(totalDe(l)!) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
