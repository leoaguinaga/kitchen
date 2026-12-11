"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/shared/ui";
import { dia, num, soles } from "./formato";

type Punto = { fecha: string; precio: number; lote: string; proveedor: string | null };

const RANGOS = [
  { id: "3m", texto: "3 meses", dias: 92 },
  { id: "6m", texto: "6 meses", dias: 183 },
  { id: "1a", texto: "1 año", dias: 366 },
] as const;

const ALTO = 220;
const M = { arriba: 12, abajo: 28, izq: 48, der: 16 };

/**
 * W4 · Precio por kg / L / u de cada ingreso (un punto por lote). Una sola serie: el título la nombra, sin leyenda.
 * Al pasar el cursor (o tocar) se ve el precio, el lote y la fecha. Debajo, la misma información como tabla.
 */
export function GraficoPrecios({ puntos, unidad }: { puntos: Punto[]; unidad: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(640);
  const [rango, setRango] = useState<(typeof RANGOS)[number]["id"]>("3m");
  const [activo, setActivo] = useState<number | null>(null);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ordenados = [...puntos].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const ultimo = ordenados.at(-1);
  const limite = ultimo ? new Date(ultimo.fecha).getTime() - RANGOS.find((r) => r.id === rango)!.dias * 86_400_000 : 0;
  const datos = ordenados.filter((p) => new Date(p.fecha).getTime() >= limite);

  const titulo = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-headline">Precio por {unidad}</h2>
        <p className="text-footnote text-fg-secondary">Cada punto es un ingreso (lote), en orden de llegada.</p>
      </div>
      <div className="flex rounded-sm bg-sunken p-0.5" role="group" aria-label="Periodo">
        {RANGOS.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={rango === r.id}
            onClick={() => setRango(r.id)}
            className={cn("h-7 rounded-[7px] px-3 text-subheadline transition-[background-color,box-shadow] duration-150", rango === r.id && "bg-surface font-semibold shadow-[0_1px_3px_rgb(0_0_0/0.12)]")}
          >
            {r.texto}
          </button>
        ))}
      </div>
    </div>
  );

  if (datos.length < 2) {
    return (
      <div className="flex flex-col gap-4">
        {titulo}
        <p className="rounded-md bg-sunken p-6 text-center text-subheadline text-fg-secondary">
          {datos.length === 0 ? "Aún no hay ingresos con precio en este periodo." : `Un solo ingreso en este periodo: ${soles(datos[0].precio)} / ${unidad} (lote ${datos[0].lote}).`}
        </p>
      </div>
    );
  }

  const precios = datos.map((d) => d.precio);
  const [minP, maxP] = [Math.min(...precios), Math.max(...precios)];
  const paso = escalon((maxP - minP || maxP * 0.1 || 1) / 3);
  const y0 = Math.floor(minP / paso) * paso;
  const y1 = Math.max(Math.ceil(maxP / paso) * paso, y0 + paso);
  const marcas: number[] = [];
  for (let v = y0; v <= y1 + paso / 2; v += paso) marcas.push(Math.round(v * 100) / 100);

  const w = ancho - M.izq - M.der;
  const h = ALTO - M.arriba - M.abajo;
  // Un punto por ingreso, espaciados por orden: varios lotes del mismo día no se apilan en una línea vertical.
  const posicion = new Map(datos.map((d, i) => [d, i]));
  const x = (d: Punto) => M.izq + (posicion.get(d)! / (datos.length - 1)) * w;
  const y = (p: number) => M.arriba + h - ((p - y0) / (y1 - y0)) * h;
  const linea = datos.map((d, i) => `${i ? "L" : "M"}${x(d).toFixed(1)},${y(d.precio).toFixed(1)}`).join(" ");
  const area = `${linea} L${x(datos.at(-1)!).toFixed(1)},${M.arriba + h} L${x(datos[0]).toFixed(1)},${M.arriba + h} Z`;
  const sel = activo !== null ? datos[activo] : null;
  const decimales = (v: number) => num(v, 2);

  function cercano(clientX: number) {
    const r = caja.current?.getBoundingClientRect();
    if (!r) return;
    const px = clientX - r.left;
    let mejor = 0;
    datos.forEach((d, i) => {
      if (Math.abs(x(d) - px) < Math.abs(x(datos[mejor]) - px)) mejor = i;
    });
    setActivo(mejor);
  }

  return (
    <div className="flex flex-col gap-4">
      {titulo}
      <div ref={caja} className="relative" onPointerMove={(e) => cercano(e.clientX)} onPointerDown={(e) => cercano(e.clientX)} onPointerLeave={() => setActivo(null)}>
        <svg width={ancho} height={ALTO} role="img" aria-label={`Precio por ${unidad} de ${datos.length} ingresos, de ${soles(datos[0].precio)} a ${soles(datos.at(-1)!.precio)}`} className="block touch-pan-y">
          <defs>
            <linearGradient id="relleno-precio" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--color-brand)" stopOpacity="0.14" />
              <stop offset="1" stopColor="var(--color-brand)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {marcas.map((v) => (
            <g key={v}>
              <line x1={M.izq} x2={ancho - M.der} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeWidth={1} />
              <text x={M.izq - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-fg-tertiary text-[11px] tabular-nums">
                {decimales(v)}
              </text>
            </g>
          ))}
          {datos.map((d, i) =>
            (i === 0 || i === datos.length - 1 || datos.length <= 7) && (i === 0 || dia(d.fecha) !== dia(datos[i - 1].fecha)) ? (
              <text key={`f${i}`} x={x(d)} y={ALTO - 8} textAnchor={i === 0 ? "start" : i === datos.length - 1 ? "end" : "middle"} className="fill-fg-tertiary text-[11px]">
                {dia(d.fecha)}
              </text>
            ) : null,
          )}
          <path d={area} fill="url(#relleno-precio)" />
          <path d={linea} fill="none" stroke="var(--color-brand)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {sel ? <line x1={x(sel)} x2={x(sel)} y1={M.arriba} y2={M.arriba + h} stroke="var(--color-line-strong)" strokeWidth={1} /> : null}
          {datos.map((d, i) => {
            const ultimoPunto = i === datos.length - 1;
            const grande = ultimoPunto || activo === i;
            return <circle key={i} cx={x(d)} cy={y(d.precio)} r={grande ? 5 : 4} fill={grande ? "var(--color-brand)" : "var(--color-surface)"} stroke="var(--color-brand)" strokeWidth={2} />;
          })}
        </svg>
        {sel ? (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-sm bg-fg px-2.5 py-1.5 text-caption whitespace-nowrap text-canvas shadow-md"
            style={{ left: Math.min(Math.max(x(sel), 70), ancho - 70), top: y(sel.precio) - 10 }}
          >
            <span className="font-semibold tabular-nums">{soles(sel.precio)}</span> · {sel.lote} · {dia(sel.fecha)}
            {sel.proveedor ? <span className="block text-canvas/70">{sel.proveedor}</span> : null}
          </div>
        ) : null}
      </div>
      <details className="text-footnote text-fg-secondary">
        <summary className="cursor-pointer select-none">Ver como tabla</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr>
              <th className="py-1 font-normal">Fecha</th>
              <th className="font-normal">Lote</th>
              <th className="font-normal">Proveedor</th>
              <th className="text-right font-normal">Precio / {unidad}</th>
            </tr>
          </thead>
          <tbody className="text-fg">
            {[...datos].reverse().map((d, i) => (
              <tr key={i} className="border-t border-line">
                <td className="py-1">{dia(d.fecha)}</td>
                <td>{d.lote}</td>
                <td>{d.proveedor ?? "—"}</td>
                <td className="text-right tabular-nums">{soles(d.precio)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

/** Paso "redondo" para el eje (0,1 · 0,2 · 0,25 · 0,5 · 1 · 2 · 5…). */
function escalon(bruto: number): number {
  const p = 10 ** Math.floor(Math.log10(bruto));
  const n = bruto / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
