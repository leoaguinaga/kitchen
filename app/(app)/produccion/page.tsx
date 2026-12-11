import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listarKardex } from "@/features/almacen";
import { listarOrdenesProduccion, type OrdenProduccionDTO } from "@/features/recetas";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion, Boton, EtiquetaEstado, Indicador, Lista, cantidad, cn, soles, unDecimal } from "@/shared/ui";

export const metadata: Metadata = { title: "Producción" };

/** W18 · Órdenes de producción con su costo real (lotes usados) frente al teórico, y el detalle por lote. */
export default function Pagina({ searchParams }: PageProps<"/produccion">) {
  return (
    <Suspense fallback={<div className="mx-4 mt-16 h-96 animate-pulse rounded-lg bg-surface lg:mx-0" />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

const fISO = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" });
const fDia = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "America/Lima" });
const fHora = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Lima" });
const dia = (iso: string) => fDia.format(new Date(iso)).replace(".", "");
const pct = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${unDecimal(Math.abs(v))} %`);

/** Lunes de esta semana (hora de Perú) en AAAA-MM-DD. */
function lunes(): string {
  const hoy = fISO.format(new Date());
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

async function Contenido({ searchParams }: Pick<PageProps<"/produccion">, "searchParams">) {
  const sp = await searchParams;
  const sesion = await requireSesion();
  const gestiona = sesion.rol !== "OPERARIO";
  const desde = lunes();
  const [ordenes, salidas] = await Promise.all([listarOrdenesProduccion(), gestiona ? listarKardex({ tipo: "SALIDA", desde }) : Promise.resolve([])]);

  const semana = ordenes.filter((o) => fISO.format(new Date(o.confirmadaEn)) >= desde);
  const unidades = semana.reduce((s, o) => s + o.cantidadProducida, 0);
  const conCosto = semana.filter((o) => o.costoRealTotal !== null && o.costoTeoricoTotal);
  const real = conCosto.reduce((s, o) => s + o.costoRealTotal!, 0);
  const teorico = conCosto.reduce((s, o) => s + o.costoTeoricoTotal!, 0);
  const variacion = teorico > 0 ? ((real - teorico) / teorico) * 100 : null;
  const mermas = salidas.filter((m) => m.motivo === "Merma");
  const valorMerma = mermas.reduce((s, m) => s + Math.abs(m.costoTotal ?? 0), 0);
  const elegida = ordenes.find((o) => o.id === sp.orden) ?? ordenes[0] ?? null;

  return (
    <main className="flex flex-col gap-4 pb-8">
      <div className="lg:hidden">
        <BarraNavegacion atras={{ href: "/recetas", etiqueta: "Recetas" }} />
      </div>
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 pt-1 lg:px-0">
        <h1 className="text-large-title">Producción</h1>
        <Boton href="/recetas" tamano="mediano" icono="plus">
          Nueva orden
        </Boton>
      </header>

      <div className="grid grid-cols-2 gap-3 px-4 lg:grid-cols-4 lg:gap-4 lg:px-0">
        <Indicador etiqueta="Órdenes esta semana" valor={semana.length} detalle={`${ordenes.length} en total`} />
        <Indicador etiqueta="Unidades producidas" valor={unidades} detalle="esta semana" />
        {gestiona ? (
          <>
            <Indicador
              etiqueta="Costo real vs teórico"
              valor={<span className={cn(variacion !== null && variacion > 0 && "text-danger")}>{pct(variacion === null ? null : Math.round(variacion * 10) / 10)}</span>}
              detalle={variacion === null ? "sin órdenes con costo" : variacion <= 0 ? "gastaste menos de lo previsto" : "gastaste más de lo previsto"}
            />
            <Indicador etiqueta="Merma registrada" valor={mermas.length} detalle={mermas.length ? `${soles(valorMerma)} esta semana` : "esta semana"} />
          </>
        ) : null}
      </div>

      {ordenes.length === 0 ? (
        <div className="mx-4 flex flex-col items-center gap-3 rounded-lg bg-surface p-8 text-center lg:mx-0">
          <p className="text-subheadline text-fg-secondary">Todavía no hay producciones. Elige una receta, calcula cuánto alcanza y confírmala.</p>
          <Boton href="/recetas" tamano="mediano">
            Ir a recetas
          </Boton>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Lista className="mx-4 lg:hidden">
            {ordenes.map((o) => (
              <Link key={o.id} href={`/produccion?orden=${o.id}#detalle`} scroll={false} className="relative flex min-h-[60px] items-center gap-3 px-4 py-2.5 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-line active:bg-sunken">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body">
                    {o.recetaNombre} × {o.cantidadProducida}
                  </p>
                  <p className="text-subheadline text-fg-secondary">
                    {o.codigo} · {dia(o.confirmadaEn)} · {o.operarioNombre}
                  </p>
                </div>
                {gestiona && o.costoRealTotal !== null ? <span className="text-body tabular-nums">{soles(o.costoRealTotal)}</span> : null}
              </Link>
            ))}
          </Lista>
          <div className="hidden overflow-hidden rounded-lg bg-surface lg:block">
            <table className="w-full text-left text-subheadline">
              <thead className="text-footnote text-fg-secondary">
                <tr className="border-b border-line">
                  <th className="py-2.5 pl-4 font-normal">Orden</th>
                  <th className="font-normal">Fecha</th>
                  <th className="font-normal">Receta</th>
                  <th className="text-right font-normal">Cant.</th>
                  <th className="pl-6 font-normal">Registró</th>
                  {gestiona ? (
                    <>
                      <th className="text-right font-normal">Teórico</th>
                      <th className="pr-4 text-right font-normal">Real</th>
                    </>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {ordenes.map((o) => (
                  <tr key={o.id} className={cn("relative border-b border-line last:border-0", elegida?.id === o.id ? "bg-brand-soft/60" : "hover:bg-sunken/50")}>
                    <td className="py-3 pl-4 font-semibold">
                      <Link href={`/produccion?orden=${o.id}`} scroll={false} replace className="after:absolute after:inset-0">
                        {o.codigo}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap text-fg-secondary">{dia(o.confirmadaEn)}</td>
                    <td>{o.recetaNombre}</td>
                    <td className="text-right tabular-nums">{o.cantidadProducida}</td>
                    <td className="pl-6">{o.operarioNombre}</td>
                    {gestiona ? (
                      <>
                        <td className="text-right tabular-nums">{o.costoTeoricoTotal !== null ? soles(o.costoTeoricoTotal) : "—"}</td>
                        <td className={cn("pr-4 text-right tabular-nums", (o.variacionCostoPct ?? 0) > 0 && "text-danger")}>{o.costoRealTotal !== null ? soles(o.costoRealTotal) : "—"}</td>
                      </>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {elegida ? <DetalleOrden orden={elegida} verCostos={gestiona} /> : null}
        </div>
      )}
    </main>
  );
}

function DetalleOrden({ orden: o, verCostos }: { orden: OrdenProduccionDTO; verCostos: boolean }) {
  return (
    <section id="detalle" className="mx-4 flex scroll-mt-4 flex-col gap-3 rounded-lg bg-surface p-5 lg:sticky lg:top-6 lg:mx-0">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-headline">Orden {o.codigo}</h2>
        <EtiquetaEstado tono="ok">Terminada</EtiquetaEstado>
      </div>
      <p className="text-subheadline text-fg-secondary">
        {o.recetaNombre} × {o.cantidadProducida} {o.unidadRendimiento}
      </p>
      <div className="flex justify-between gap-3 text-subheadline">
        <span className="text-fg-secondary">Registró</span>
        <span className="font-semibold">
          {o.operarioNombre} · {dia(o.confirmadaEn)} {fHora.format(new Date(o.confirmadaEn))}
        </span>
      </div>
      {o.notas ? <p className="rounded-md bg-sunken p-3 text-footnote">{o.notas}</p> : null}
      <div className="h-px bg-line" />
      <h3 className="text-subheadline-strong text-fg-secondary">Consumo por lote (FEFO)</h3>
      <ul className="flex flex-col gap-2.5">
        {o.consumos.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-subheadline">{c.insumoNombre}</p>
              <p className="text-footnote text-fg-secondary">
                {c.codigoLote} · {cantidad(c.cantidadConsumida, c.unidad)}
              </p>
            </div>
            {verCostos ? <span className="text-subheadline-strong tabular-nums">{c.costoSubtotal !== null ? soles(c.costoSubtotal) : "Pendiente"}</span> : null}
          </li>
        ))}
      </ul>
      {verCostos ? (
        <>
          <div className="h-px bg-line" />
          <dl className="flex flex-col gap-1.5 text-subheadline">
            <div className="flex justify-between gap-3">
              <dt className="text-fg-secondary">Costo real</dt>
              <dd className="font-semibold tabular-nums">
                {o.costoRealTotal !== null ? soles(o.costoRealTotal) : "—"}
                {o.costoRealUnitario !== null ? ` · ${soles(o.costoRealUnitario)} c/u` : ""}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-fg-secondary">Teórico</dt>
              <dd className="tabular-nums">
                {o.costoTeoricoTotal !== null ? soles(o.costoTeoricoTotal) : "—"}
                {o.costoTeoricoTotal !== null && o.cantidadProducida ? ` · ${soles(o.costoTeoricoTotal / o.cantidadProducida)} c/u` : ""}
              </dd>
            </div>
            {o.variacionCostoPct !== null ? (
              <div className="flex justify-between gap-3">
                <dt className="text-fg-secondary">Diferencia</dt>
                <dd className={cn("font-semibold tabular-nums", o.variacionCostoPct > 0 ? "text-danger" : "text-ok")}>{pct(o.variacionCostoPct)}</dd>
              </div>
            ) : null}
          </dl>
          {o.tienePreciosPendientes ? <p className="text-footnote text-warn">Estimado: algún lote usado aún no tiene precio.</p> : null}
        </>
      ) : null}
    </section>
  );
}
