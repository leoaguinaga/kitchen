"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Boton, BotonIcono, Icono, cn, decimal, factor, num, presentacion, soles, type UnidadBase } from "@/shared/ui";
import { guardarRecetaAction } from "../api/actions";
import type { RecetaDetalleDTO } from "../api/tipos";

export type InsumoReceta = { id: string; nombre: string; unidad: UnidadBase; costoPromedioUnitario: number | null; precioPendiente: boolean };

type Fila = { insumoId: string; cantidad: string };

/**
 * W17 · Crear o editar una receta: insumos en g / ml / u, rinde, merma y precio de venta. El costo y el margen se
 * recalculan al escribir, con el costo promedio ponderado del stock.
 */
export function EditorReceta({ receta, insumos }: { receta: RecetaDetalleDTO | null; insumos: InsumoReceta[] }) {
  const id = useId();
  const router = useRouter();
  const [nombre, setNombre] = useState(receta?.nombre ?? "");
  const [codigo, setCodigo] = useState(receta?.codigo ?? "");
  const [rinde, setRinde] = useState(String(receta?.rendimientoUnidades ?? 1));
  const [unidad, setUnidad] = useState(receta?.unidadRendimiento ?? "unidad");
  const [merma, setMerma] = useState(String(receta?.mermaPct ?? 0).replace(".", ","));
  const [precio, setPrecio] = useState(receta?.precioVenta != null ? num(receta.precioVenta, 2) : "");
  const [filas, setFilas] = useState<Fila[]>(receta?.ingredientes.map((i) => ({ insumoId: i.insumoId, cantidad: String(i.cantidad) })) ?? []);
  const [agregar, setAgregar] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  const porId = new Map(insumos.map((i) => [i.id, i]));
  const mermaN = decimal(merma) ?? 0;
  const rindeN = Math.max(0, Math.round(decimal(rinde) ?? 0));
  const precioN = decimal(precio);
  const detalle = filas.map((f) => {
    const ins = porId.get(f.insumoId);
    const cant = Math.max(0, Math.round(decimal(f.cantidad) ?? 0));
    const costo = ins?.costoPromedioUnitario != null ? cant * (1 + mermaN / 100) * ins.costoPromedioUnitario : null;
    return { ...f, ins, cant, costo };
  });
  const sinCosto = detalle.some((d) => d.costo === null);
  const estimado = sinCosto || detalle.some((d) => d.ins?.precioPendiente);
  const total = detalle.reduce((s, d) => s + (d.costo ?? 0), 0);
  const porUnidad = rindeN > 0 ? total / rindeN : null;
  const margen = precioN && porUnidad !== null && precioN > 0 ? ((precioN - porUnidad) / precioN) * 100 : null;
  const disponibles = insumos.filter((i) => !filas.some((f) => f.insumoId === i.id));
  const valido = nombre.trim().length >= 2 && rindeN > 0 && unidad.trim() && detalle.length > 0 && detalle.every((d) => d.cant > 0) && mermaN >= 0 && mermaN < 100;

  function guardar() {
    setError(null);
    iniciar(async () => {
      const r = await guardarRecetaAction({
        recetaId: receta?.id,
        nombre: nombre.trim(),
        codigo: codigo.trim() || undefined,
        rendimientoUnidades: rindeN,
        unidadRendimiento: unidad.trim(),
        mermaPct: mermaN,
        precioVenta: precioN ?? null,
        ingredientes: detalle.map((d) => ({ insumoId: d.insumoId, cantidad: d.cant })),
      });
      if (!r.ok) return setError(r.mensaje);
      router.replace(`/recetas/${r.data.id}`);
      router.refresh();
    });
  }

  const base = "rounded-md border border-line-strong bg-surface px-3 text-body outline-none focus:border-brand";
  const caja = `h-11 ${base}`;
  const cajaChica = `h-9 ${base}`;

  return (
    <div className="flex flex-col gap-4 px-4 pb-10 lg:px-0">
      <header className="flex flex-wrap items-end justify-between gap-3 pt-1">
        <h1 className="text-large-title text-balance">{receta ? receta.nombre : "Nueva receta"}</h1>
        <div className="flex gap-2">
          <Boton tamano="mediano" estilo="gris" href={receta ? `/recetas/${receta.id}` : "/recetas"}>
            Cancelar
          </Boton>
          <Boton tamano="mediano" disabled={!valido || guardando} onClick={guardar}>
            {guardando ? "Guardando…" : receta ? "Guardar cambios" : "Crear receta"}
          </Boton>
        </div>
      </header>
      {error ? (
        <p role="alert" className="text-footnote text-danger">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-4">
          <section className="grid grid-cols-2 gap-3 rounded-lg bg-surface p-5 sm:grid-cols-[2fr_1fr_0.7fr_1fr_0.8fr]">
            <Campo etiqueta="Nombre" id={`${id}-n`} className="col-span-2 sm:col-span-1">
              <input id={`${id}-n`} value={nombre} onChange={(e) => setNombre(e.target.value)} className={cn(caja, "w-full")} placeholder="Torta de chocolate 20 cm" />
            </Campo>
            <Campo etiqueta="Código" id={`${id}-c`}>
              <input id={`${id}-c`} value={codigo} onChange={(e) => setCodigo(e.target.value)} className={cn(caja, "w-full")} placeholder="Opcional" />
            </Campo>
            <Campo etiqueta="Rinde" id={`${id}-r`}>
              <input id={`${id}-r`} inputMode="numeric" value={rinde} onChange={(e) => setRinde(e.target.value.replace(/\D/g, ""))} className={cn(caja, "w-full tabular-nums")} />
            </Campo>
            <Campo etiqueta="Unidad" id={`${id}-u`}>
              <input id={`${id}-u`} value={unidad} onChange={(e) => setUnidad(e.target.value)} className={cn(caja, "w-full")} placeholder="torta" />
            </Campo>
            <Campo etiqueta="Merma" id={`${id}-m`}>
              <span className={cn(caja, "flex items-center gap-1 focus-within:border-brand")}>
                <input id={`${id}-m`} inputMode="decimal" value={merma} onChange={(e) => setMerma(e.target.value)} className="w-full min-w-0 bg-transparent tabular-nums outline-none" />
                <span className="text-fg-secondary">%</span>
              </span>
            </Campo>
          </section>

          <section className="overflow-hidden rounded-lg bg-surface">
            {detalle.length === 0 ? (
              <p className="p-5 text-subheadline text-fg-secondary">Agrega los insumos de la receta para un lote de {rindeN || 1} {unidad || "unidad"}.</p>
            ) : (
              <>
                <ul className="flex flex-col sm:hidden">
                  {detalle.map((d, n) => (
                    <li key={d.insumoId} className="flex items-center gap-3 border-b border-line px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-subheadline-strong">{d.ins?.nombre ?? "Insumo"}</p>
                        <p className="text-footnote text-fg-secondary">{d.costo !== null ? soles(d.costo) : "sin precio"}</p>
                      </div>
                      <span className="flex items-center gap-1.5">
                        <input aria-label={`Cantidad de ${d.ins?.nombre}`} inputMode="numeric" value={d.cantidad} onChange={(e) => setFilas((f) => f.map((x, i) => (i === n ? { ...x, cantidad: e.target.value.replace(/\D/g, "") } : x)))} className={cn(caja, "w-20 text-right tabular-nums")} />
                        <span className="w-6 text-subheadline text-fg-secondary">{d.ins?.unidad}</span>
                      </span>
                      <BotonIcono icono="x" etiqueta={`Quitar ${d.ins?.nombre}`} tamano={30} onClick={() => setFilas((f) => f.filter((_, i) => i !== n))} />
                    </li>
                  ))}
                </ul>
                <table className="hidden w-full text-left text-subheadline sm:table">
                  <thead className="text-footnote text-fg-secondary">
                    <tr className="border-b border-line">
                      <th className="py-2.5 pl-4 font-normal">Insumo</th>
                      <th className="font-normal">Cantidad</th>
                      <th className="font-normal">Unidad</th>
                      <th className="font-normal">Costo promedio</th>
                      <th className="text-right font-normal">Costo</th>
                      <th className="w-14" />
                    </tr>
                  </thead>
                  <tbody>
                    {detalle.map((d, n) => (
                      <tr key={d.insumoId} className="border-b border-line">
                        <td className="py-2.5 pl-4 font-semibold">{d.ins?.nombre ?? "Insumo"}</td>
                        <td>
                          <input
                            aria-label={`Cantidad de ${d.ins?.nombre}`}
                            inputMode="numeric"
                            value={d.cantidad}
                            onChange={(e) => setFilas((f) => f.map((x, i) => (i === n ? { ...x, cantidad: e.target.value.replace(/\D/g, "") } : x)))}
                            className={cn(cajaChica, "w-20 tabular-nums")}
                          />
                        </td>
                        <td className="text-fg-secondary">{d.ins?.unidad}</td>
                        <td className="text-fg-secondary">
                          {d.ins?.costoPromedioUnitario != null ? `${soles(d.ins.costoPromedioUnitario * factor(d.ins.unidad))} / ${presentacion(d.ins.unidad)}` : "Sin precio"}
                          {d.ins?.precioPendiente ? " · estimado" : ""}
                        </td>
                        <td className="text-right tabular-nums">{d.costo !== null ? soles(d.costo) : "—"}</td>
                        <td className="pr-2 text-right">
                          <BotonIcono icono="x" etiqueta={`Quitar ${d.ins?.nombre}`} tamano={30} onClick={() => setFilas((f) => f.filter((_, i) => i !== n))} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
            {disponibles.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 p-4">
                <select aria-label="Insumo para agregar" value={agregar} onChange={(e) => setAgregar(e.target.value)} className={cn(cajaChica, "min-w-48 flex-1 sm:flex-none")}>
                  <option value="">Elegir insumo…</option>
                  {disponibles.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nombre}
                    </option>
                  ))}
                </select>
                <Boton
                  tamano="mediano"
                  estilo="tintado"
                  icono="plus"
                  disabled={!agregar}
                  onClick={() => {
                    setFilas((f) => [...f, { insumoId: agregar, cantidad: "" }]);
                    setAgregar("");
                  }}
                >
                  Agregar insumo
                </Boton>
              </div>
            ) : null}
          </section>
        </div>

        <aside className="flex flex-col gap-3 rounded-lg bg-surface p-5 lg:sticky lg:top-6">
          <h2 className="flex items-center gap-2 text-headline">
            <Icono nombre="calculator" tamano={20} />
            Costo
          </h2>
          <dl className="flex flex-col gap-2 text-subheadline">
            <div className="flex justify-between gap-3">
              <dt className="text-fg-secondary">Insumos (lote, con merma)</dt>
              <dd className="font-semibold tabular-nums">{soles(total)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-fg-secondary">Por {unidad || "unidad"}</dt>
              <dd className="font-semibold tabular-nums">{porUnidad !== null ? soles(porUnidad) : "—"}</dd>
            </div>
          </dl>
          <div className="h-px bg-line" />
          <label htmlFor={`${id}-p`} className="flex items-center justify-between gap-3 text-subheadline">
            <span className="text-fg-secondary">Precio de venta</span>
            <span className={cn(cajaChica, "flex w-32 items-center gap-1 focus-within:border-brand")}>
              <span className="text-fg-secondary">S/</span>
              <input id={`${id}-p`} inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="0,00" className="w-full min-w-0 bg-transparent text-right tabular-nums outline-none" />
            </span>
          </label>
          <div className="flex justify-between gap-3 text-subheadline">
            <span className="text-fg-secondary">Margen sobre insumos</span>
            <span className={cn("font-semibold tabular-nums", margen === null ? "" : margen < 30 ? "text-danger" : margen < 50 ? "text-warn" : "text-ok")}>
              {margen !== null ? `${Math.round(margen)} %` : "—"}
            </span>
          </div>
          <p className="text-footnote text-fg-tertiary">
            Costo con el promedio ponderado del stock.{estimado ? " Estimado: hay insumos sin precio o con lotes de precio pendiente." : ""}
          </p>
          {receta ? <p className="text-footnote text-fg-tertiary">Las producciones ya hechas conservan el costo con el que se hicieron.</p> : null}
        </aside>
      </div>
    </div>
  );
}

function Campo({ etiqueta, id, className, children }: { etiqueta: string; id: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-subheadline-strong">
        {etiqueta}
      </label>
      {children}
    </div>
  );
}
