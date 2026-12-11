import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listarAjustesInventario, listarInsumos, listarLotesPrecioPendiente, listarProveedores, obtenerDetalleInsumo } from "@/features/almacen";
import { AjusteInventario, AjustesPendientes } from "@/features/almacen/ui/ajuste-inventario";
import { diasParaVencer, soles } from "@/features/almacen/ui/formato";
import { ListaInsumosMovil, TablaInsumos, UsarPrimero } from "@/features/almacen/ui/lista-insumos";
import { NuevoInsumo } from "@/features/almacen/ui/nuevo-insumo";
import { RegistrarIngreso } from "@/features/almacen/ui/registrar-ingreso";
import { requireSesion } from "@/shared/auth";
import { Boton, Icono, Indicador, Lista, SegmentoEnlaces, TituloGrande } from "@/shared/ui";

export const metadata: Metadata = { title: "Almacén" };

/** M21 (celular) y W3 (web): stock por insumo, lo que vence primero y accesos a ingreso, salida y precios. */
export default function Pagina({ searchParams }: PageProps<"/almacen">) {
  return (
    <Suspense fallback={<Esqueleto />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

type Filtro = "" | "bajo" | "vence";
const url = (filtro: Filtro, q: string) => {
  const p = new URLSearchParams();
  if (filtro) p.set("filtro", filtro);
  if (q) p.set("q", q);
  const s = p.toString();
  return s ? `/almacen?${s}` : "/almacen";
};

async function Contenido({ searchParams }: Pick<PageProps<"/almacen">, "searchParams">) {
  const sp = await searchParams;
  const sesion = await requireSesion();
  const gestiona = sesion.rol !== "OPERARIO";
  const filtro: Filtro = sp.filtro === "bajo" || sp.filtro === "vence" ? sp.filtro : "";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";

  const [insumos, proveedores, pendientes, ajustes] = await Promise.all([
    listarInsumos({ soloActivos: true }),
    listarProveedores(),
    gestiona ? listarLotesPrecioPendiente() : Promise.resolve([]),
    gestiona ? listarAjustesInventario({ soloPendientes: true }) : Promise.resolve([]),
  ]);

  // Lotes de los insumos que vencen pronto: "Usar primero" (M21) y filas abiertas (W3).
  const porVencer = insumos.filter((i) => i.porVencer);
  const detalles = await Promise.all(porVencer.map((i) => obtenerDetalleInsumo(i.id)));
  const lotesPorInsumo = new Map(detalles.filter((d) => d !== null).map((d) => [d.id, d.lotes.filter((l) => l.cantidadDisponible > 0)]));
  const lotesUrgentes = [...lotesPorInsumo.values()].flat().filter((l) => l.fechaVencimiento && diasParaVencer(l.fechaVencimiento) <= 7);

  const bajo = insumos.filter((i) => i.bajoStock);
  const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const visibles = insumos
    .filter((i) => (filtro === "bajo" ? i.bajoStock : filtro === "vence" ? i.porVencer : true))
    .filter((i) => !q || normalizar(i.nombre).includes(normalizar(q)));
  const listaCategorias = [...new Set(insumos.map((i) => i.categoria).filter((c): c is string => Boolean(c)))].sort((a, b) => a.localeCompare(b, "es"));
  const categorias = listaCategorias.length;
  const valor = insumos.reduce((s, i) => s + i.stockActual * (i.costoPromedioUnitario ?? 0), 0);

  const insumosIngreso = insumos.map((i) => ({ id: i.id, nombre: i.nombre, unidad: i.unidad, ultimoPrecioPresentacion: i.ultimoPrecioPresentacion }));
  const insumosAjuste = insumos.map((i) => ({ id: i.id, nombre: i.nombre, unidad: i.unidad, stockActual: i.stockActual, costoPromedioUnitario: i.costoPromedioUnitario }));
  const nombresProveedores = proveedores.filter((p) => p.activo).map((p) => p.nombre);

  const segmento = [
    { href: url("", q), texto: "Todos", activo: filtro === "" },
    { href: url("bajo", q), texto: "Stock bajo", activo: filtro === "bajo" },
    { href: url("vence", q), texto: "Por vencer", activo: filtro === "vence" },
  ];

  return (
    <main className="flex flex-col gap-5">
      {/* Celular · M21 */}
      <div className="flex flex-col gap-5 pb-6 lg:hidden">
        <TituloGrande titulo="Almacén" accesorio={gestiona ? <NuevoInsumo categorias={listaCategorias} estilo="simple" /> : undefined} />
        <div className="grid grid-cols-2 gap-3 px-4">
          <Link href={url("vence", "")} className="transition-transform duration-150 active:scale-[0.98]">
            <Indicador etiqueta="Por vencer" valor={porVencer.length} detalle="en 7 días" />
          </Link>
          <Link href={url("bajo", "")} className="transition-transform duration-150 active:scale-[0.98]">
            <Indicador etiqueta="Stock bajo" valor={bajo.length} detalle="bajo el mínimo" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 px-4">
          <Boton href="/almacen/ingreso" estilo="tintado" tamano="mediano">
            Registrar ingreso
          </Boton>
          <Boton href="/almacen/salida" estilo="tintado" tamano="mediano">
            Registrar salida
          </Boton>
        </div>
        {gestiona && pendientes.length > 0 ? (
          <Lista className="mx-4">
            <Link href="/almacen/precios" className="flex h-12 items-center gap-3 px-4 active:bg-sunken">
              <Icono nombre="alert" tamano={20} className="text-warn" />
              <span className="flex-1 text-body">Precios pendientes</span>
              <span className="text-body text-fg-secondary tabular-nums">{pendientes.length}</span>
              <Icono nombre="chevron-right" tamano={16} className="text-fg-tertiary" />
            </Link>
          </Lista>
        ) : null}
        <AjustesPendientes ajustes={ajustes} puedeResolver={sesion.rol === "DUENO"} />
        {filtro === "" && !q ? <UsarPrimero lotes={lotesUrgentes} /> : null}
        {filtro !== "" ? (
          <div className="px-4">
            <SegmentoEnlaces etiqueta="Filtrar insumos" opciones={segmento} />
          </div>
        ) : null}
        <ListaInsumosMovil insumos={visibles} />
      </div>

      {/* Web · W3 */}
      <div className="hidden flex-col gap-4 lg:flex">
        <header className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <h1 className="text-large-title">Almacén</h1>
          <div className="flex gap-2">
            {gestiona ? <NuevoInsumo categorias={listaCategorias} estilo="gris" /> : null}
            {gestiona ? <AjusteInventario insumos={insumosAjuste} esDueno={sesion.rol === "DUENO"} /> : null}
            <RegistrarIngreso insumos={insumosIngreso} proveedores={nombresProveedores} />
          </div>
        </header>
        <div className="grid grid-cols-4 gap-4">
          <Indicador etiqueta="Insumos activos" valor={insumos.length} detalle={`en ${categorias} ${categorias === 1 ? "categoría" : "categorías"}`} />
          <Indicador etiqueta="Stock bajo" valor={<span className={bajo.length ? "text-danger" : ""}>{bajo.length}</span>} detalle="bajo el mínimo" />
          <Indicador etiqueta="Por vencer" valor={<span className={porVencer.length ? "text-warn" : ""}>{porVencer.length}</span>} detalle="en los próximos 7 días" />
          {gestiona ? (
            <Indicador etiqueta="Valor del inventario" valor={soles(valor, 0)} detalle="al costo promedio" />
          ) : (
            <Indicador etiqueta="Lotes en stock" valor={insumos.reduce((s, i) => s + i.lotesActivos, 0)} detalle="activos" />
          )}
        </div>
        {gestiona && pendientes.length > 0 ? (
          <Link href="/almacen/precios" className="flex items-center gap-3 rounded-lg bg-warn-soft px-4 py-3 text-subheadline transition-opacity hover:opacity-90">
            <Icono nombre="alert" tamano={18} className="text-warn" />
            <span className="flex-1">
              <strong className="font-semibold">
                {pendientes.length} {pendientes.length === 1 ? "lote" : "lotes"} sin precio.
              </strong>{" "}
              Mientras falten, el costo de las recetas es estimado.
            </span>
            <span className="text-brand">Completar precios</span>
            <Icono nombre="chevron-right" tamano={16} className="text-brand" />
          </Link>
        ) : null}
        <AjustesPendientes ajustes={ajustes} puedeResolver={sesion.rol === "DUENO"} />
        <section className="overflow-hidden rounded-lg bg-surface">
          <div className="flex items-center justify-between gap-3 p-4">
            <SegmentoEnlaces etiqueta="Filtrar insumos" opciones={segmento} className="w-80" />
            <form action="/almacen" className="flex h-9 w-64 items-center gap-2 rounded-sm bg-sunken px-3 text-subheadline focus-within:outline-2 focus-within:outline-brand">
              {filtro ? <input type="hidden" name="filtro" value={filtro} /> : null}
              <Icono nombre="search" tamano={16} className="text-fg-tertiary" />
              <input name="q" defaultValue={q} placeholder="Buscar insumo" aria-label="Buscar insumo" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-fg-tertiary" />
            </form>
          </div>
          <TablaInsumos insumos={visibles} lotesPorInsumo={lotesPorInsumo} />
        </section>
      </div>
    </main>
  );
}

function Esqueleto() {
  return (
    <div className="flex animate-pulse flex-col gap-4 px-4 pt-1 lg:px-0" aria-busy>
      <div className="h-10 w-40 rounded-md bg-sunken" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="h-24 rounded-lg bg-surface" />
        <div className="h-24 rounded-lg bg-surface" />
      </div>
      <div className="h-96 rounded-lg bg-surface" />
    </div>
  );
}
