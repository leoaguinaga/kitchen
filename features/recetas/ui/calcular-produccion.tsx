"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Aviso, BarraInferior, Boton, Hoja, Icono, Lista, cantidad, cn, soles, unDecimal } from "@/shared/ui";
import { confirmarProduccionAction } from "../api/actions";
import type { OrdenProduccionDTO, RecetaDetalleDTO } from "../api/tipos";

/** Igual que el servidor (calcularPlanProduccion): cantidad × N / rinde × (1 + merma), redondeado hacia arriba. */
function necesario(cant: number, n: number, receta: Pick<RecetaDetalleDTO, "rendimientoUnidades" | "mermaPct">) {
  return Math.max(1, Math.ceil(cant * (n / receta.rendimientoUnidades) * (1 + receta.mermaPct / 100)));
}

/** Cuántas unidades alcanzan con el stock de hoy, y qué insumo limita. */
function alcanza(receta: RecetaDetalleDTO): { n: number; limita: string | null } {
  if (receta.ingredientes.length === 0) return { n: 0, limita: null };
  let n = Math.floor(
    Math.min(...receta.ingredientes.map((i) => i.stockActual / ((i.cantidad / receta.rendimientoUnidades) * (1 + receta.mermaPct / 100)))),
  );
  while (n > 0 && receta.ingredientes.some((i) => necesario(i.cantidad, n, receta) > i.stockActual)) n--;
  const limita = [...receta.ingredientes].sort(
    (a, b) => a.stockActual / necesario(a.cantidad, Math.max(n, 1), receta) - b.stockActual / necesario(b.cantidad, Math.max(n, 1), receta),
  )[0];
  return { n: Math.max(0, n), limita: limita?.insumoNombre ?? null };
}

const plural = (n: number, unidad: string) => (n === 1 || unidad.endsWith("s") ? unidad : /[aeiou]$/i.test(unidad) ? `${unidad}s` : `${unidad}es`);

/**
 * M24 · «Voy a producir N»: insumos necesarios frente al stock, cuánto alcanza y el costo teórico (solo dueño y
 * supervisor). M25 · Confirmar: descuenta los lotes que vencen primero y guarda el costo real.
 */
export function CalcularProduccion({ receta, verCostos }: { receta: RecetaDetalleDTO; verCostos: boolean }) {
  const router = useRouter();
  const [n, setN] = useState(receta.rendimientoUnidades);
  const [texto, setTexto] = useState(String(receta.rendimientoUnidades));
  const [confirmar, setConfirmar] = useState<number | null>(null);
  const [notas, setNotas] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [hecha, setHecha] = useState<OrdenProduccionDTO | null>(null);
  const [enviando, iniciar] = useTransition();

  const u = receta.unidadRendimiento;
  const filas = receta.ingredientes.map((i) => {
    const nec = necesario(i.cantidad, n, receta);
    return { ...i, nec, falta: Math.max(0, nec - i.stockActual) };
  });
  const faltan = filas.filter((f) => f.falta > 0);
  const tope = alcanza(receta);
  const costoTotal = verCostos && filas.every((f) => f.costoUnitario !== null) ? filas.reduce((s, f) => s + f.nec * f.costoUnitario!, 0) : null;

  const poner = (v: number) => {
    const limpio = Math.max(1, Math.min(9999, Math.round(v)));
    setN(limpio);
    setTexto(String(limpio));
  };

  function producir(cantidadAProducir: number) {
    setError(null);
    iniciar(async () => {
      const r = await confirmarProduccionAction({ recetaId: receta.id, cantidadAProducir, notas: notas.trim() || undefined });
      if (!r.ok) return setError(r.mensaje);
      setConfirmar(null);
      setHecha(r.data);
      window.scrollTo({ top: 0 });
    });
  }

  if (hecha) return <OrdenHecha orden={hecha} verCostos={verCostos} onOtra={() => { setHecha(null); router.refresh(); }} />;

  const aProducir = confirmar ?? n;
  const planConfirmar = receta.ingredientes.map((i) => ({ ...i, nec: necesario(i.cantidad, aProducir, receta) }));

  return (
    <>
      <div className="flex flex-col gap-5 px-4 pb-48 lg:px-0">
        <section className="flex flex-col gap-2 rounded-lg bg-surface p-4" aria-label="Cantidad a producir">
          <span className="text-subheadline-strong text-fg-secondary">Voy a producir</span>
          <div className="flex items-center justify-between gap-3">
            <button type="button" aria-label="Uno menos" onClick={() => poner(n - 1)} disabled={n <= 1} className="flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand transition-transform duration-150 active:scale-90 disabled:opacity-40">
              <Icono nombre="minus" tamano={22} />
            </button>
            <label className="flex items-baseline gap-2">
              <input
                inputMode="numeric"
                aria-label={`Cantidad de ${plural(2, u)}`}
                value={texto}
                onChange={(e) => {
                  const limpio = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setTexto(limpio);
                  if (Number(limpio) > 0) setN(Number(limpio));
                }}
                onBlur={() => poner(n)}
                className="w-[3ch] min-w-[2ch] bg-transparent text-right text-[44px] leading-none font-bold tabular-nums outline-none"
                style={{ width: `${Math.max(texto.length, 1) + 0.5}ch` }}
              />
              <span className="text-body text-fg-secondary">{plural(n, u)}</span>
            </label>
            <button type="button" aria-label="Uno más" onClick={() => poner(n + 1)} className="flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand transition-transform duration-150 active:scale-90">
              <Icono nombre="plus" tamano={22} />
            </button>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between px-1">
            <h2 className="text-title-3">
              Insumos para {n} {plural(n, u)}
            </h2>
            <span className="text-subheadline text-fg-secondary">necesitas / hay</span>
          </div>
          <Lista>
            {filas.map((f) => (
              <div key={f.id} className="relative flex min-h-[52px] items-center justify-between gap-3 px-4 py-2.5 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-line">
                <div className="min-w-0">
                  <p className="text-body">{f.insumoNombre}</p>
                  {f.falta > 0 ? <p className="text-footnote text-danger">Faltan {cantidad(f.falta, f.unidad)}</p> : null}
                </div>
                <span className={cn("text-body whitespace-nowrap tabular-nums", f.falta > 0 && "text-danger")}>
                  {cantidad(f.nec, f.unidad, false)} / {cantidad(f.stockActual, f.unidad)}
                </span>
              </div>
            ))}
          </Lista>
        </section>

        {faltan.length > 0 ? (
          <Aviso tono="alerta" titulo={tope.n > 0 ? `Con el stock de hoy alcanzan ${tope.n} ${plural(tope.n, u)}` : "Con el stock de hoy no alcanza ni para una"}>
            {faltan.length === 1 ? `${faltan[0].insumoNombre} es el que limita.` : `Faltan ${faltan.map((f) => f.insumoNombre.toLowerCase()).join(", ")}.`}
          </Aviso>
        ) : null}

        {verCostos ? (
          <dl className="flex flex-col gap-2 rounded-lg bg-surface p-4 text-subheadline">
            <div className="flex justify-between gap-3">
              <dt className="text-fg-secondary">Costo teórico por {u}</dt>
              <dd className="font-semibold tabular-nums">{costoTotal !== null ? soles(costoTotal / n) : "—"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-fg-secondary">
                Costo de {n} {plural(n, u)}
              </dt>
              <dd className="font-semibold tabular-nums">{costoTotal !== null ? soles(costoTotal) : "—"}</dd>
            </div>
            <p className="text-footnote text-fg-tertiary">
              Con el costo promedio del stock{receta.tienePreciosPendientes ? " (estimado: hay lotes con precio pendiente)" : ""}. Solo lo ven dueño y supervisor.
            </p>
          </dl>
        ) : null}
      </div>

      <BarraInferior>
        {faltan.length === 0 ? (
          <Boton completo onClick={() => setConfirmar(n)}>
            Producir {n} {plural(n, u)}
          </Boton>
        ) : tope.n > 0 ? (
          <>
            <Boton completo onClick={() => setConfirmar(tope.n)}>
              Producir {tope.n} {plural(tope.n, u)} (lo que alcanza)
            </Boton>
            <Boton completo estilo="simple" onClick={() => poner(tope.n)}>
              Cambiar cantidad a {tope.n}
            </Boton>
          </>
        ) : (
          <Boton completo estilo="gris" disabled>
            Falta stock para producir
          </Boton>
        )}
      </BarraInferior>

      <Hoja abierta={confirmar !== null} onCerrar={() => setConfirmar(null)} titulo="Confirmar producción">
        <p className="-mt-2 text-center text-headline">
          {receta.nombre} × {aProducir}
        </p>
        <section className="flex flex-col gap-1">
          <h3 className="text-title-3">Se descuenta del almacén</h3>
          <p className="text-footnote text-fg-secondary">De los lotes que vencen primero (FEFO). El detalle por lote queda en el kardex.</p>
        </section>
        <ul className="flex flex-col">
          {planConfirmar.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-0">
              <span className="text-body">{i.insumoNombre}</span>
              <span className="text-body tabular-nums">{cantidad(i.nec, i.unidad)}</span>
            </li>
          ))}
        </ul>
        <label className="flex flex-col gap-1.5">
          <span className="text-subheadline-strong">Notas</span>
          <input value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Opcional: pedido, turno…" className="h-11 rounded-md bg-sunken px-3.5 text-body outline-none placeholder:text-fg-tertiary focus:outline-2 focus:outline-brand" />
        </label>
        {error ? (
          <p role="alert" className="text-footnote text-danger">
            {error}
          </p>
        ) : null}
        <Boton completo disabled={enviando} onClick={() => producir(aProducir)}>
          {enviando ? "Descontando…" : "Confirmar y descontar"}
        </Boton>
        <p className="-mt-2 flex items-center justify-center gap-1.5 text-footnote text-fg-secondary">
          <Icono nombre="lock" tamano={13} />
          Queda a tu nombre en el kardex
        </p>
      </Hoja>
    </>
  );
}

/** Después de confirmar: lo que se descontó de cada lote y el costo real frente al teórico. */
function OrdenHecha({ orden, verCostos, onOtra }: { orden: OrdenProduccionDTO; verCostos: boolean; onOtra: () => void }) {
  const router = useRouter();
  const v = orden.variacionCostoPct;
  return (
    <div className="flex flex-col items-center gap-5 px-4 pt-6 pb-48 text-center lg:px-0">
      <span className="flex size-16 animate-aparecer items-center justify-center rounded-full bg-ok text-on-brand">
        <Icono nombre="check" tamano={34} />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-title-1">Producción registrada</h1>
        <p className="text-subheadline text-fg-secondary">
          Orden {orden.codigo} · {orden.recetaNombre} × {orden.cantidadProducida}
        </p>
      </div>
      <Lista className="w-full text-left">
        {orden.consumos.map((c) => (
          <div key={c.id} className="relative flex min-h-[56px] items-center justify-between gap-3 px-4 py-2 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-line">
            <div className="min-w-0">
              <p className="text-body">{c.insumoNombre}</p>
              <p className="text-footnote text-fg-secondary">Lote {c.codigoLote}</p>
            </div>
            <span className="text-body tabular-nums">{cantidad(c.cantidadConsumida, c.unidad)}</span>
          </div>
        ))}
      </Lista>
      {verCostos && orden.costoRealTotal !== null ? (
        <dl className="flex w-full flex-col gap-2 rounded-lg bg-surface p-4 text-left text-subheadline">
          <div className="flex justify-between gap-3">
            <dt className="text-fg-secondary">Costo real (lotes usados)</dt>
            <dd className="font-semibold tabular-nums">{soles(orden.costoRealTotal)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="whitespace-nowrap text-fg-secondary">Por {orden.unidadRendimiento} · vs teórico</dt>
            <dd className={cn("font-semibold tabular-nums", v !== null && v < 0 ? "text-ok" : v !== null && v > 0 ? "text-danger" : "")}>
              {orden.costoRealUnitario !== null ? soles(orden.costoRealUnitario) : "—"}
              {v !== null && v !== 0 ? ` · ${unDecimal(Math.abs(v))} % ${v < 0 ? "menos" : "más"}` : ""}
            </dd>
          </div>
          {orden.tienePreciosPendientes ? <p className="text-footnote text-warn">Estimado: algún lote usado aún no tiene precio.</p> : null}
        </dl>
      ) : null}
      <BarraInferior>
        <Boton
          completo
          onClick={() => {
            router.replace("/recetas");
            router.refresh();
          }}
        >
          Volver a Recetas
        </Boton>
        <Boton completo estilo="simple" onClick={onOtra}>
          Producir otra vez
        </Boton>
      </BarraInferior>
    </div>
  );
}
