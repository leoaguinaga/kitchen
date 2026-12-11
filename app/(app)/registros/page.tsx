import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listarPlantillas, listarRegistros } from "@/features/registros/api/consultas";
import { FiltrosRegistros } from "@/features/registros/ui/filtros-registros";
import { urlRegistros, type Filtros } from "@/features/registros/ui/url-registros";
import { fechaLima, sumarDias } from "@/features/registros/ui/formato";
import { ListaRegistrosMovil, TablaRegistros } from "@/features/registros/ui/lista-registros";
import { PanelExpediente } from "@/features/registros/ui/panel-expediente";
import { requireSesion } from "@/shared/auth";
import { Icono, Lista, SegmentoEnlaces, TituloGrande } from "@/shared/ui";

export const metadata: Metadata = { title: "Registros" };

/** M14 (celular) y W5 (web): historial de registros firmados y expediente PDF. */
export default function Pagina({ searchParams }: PageProps<"/registros">) {
  return (
    <Suspense fallback={<Esqueleto />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

const texto = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const esFecha = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

async function Contenido({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const sesion = await requireSesion();
  const hoy = fechaLima();
  const hasta = esFecha(texto(sp.hasta)) ? texto(sp.hasta) : hoy;
  const desde = esFecha(texto(sp.desde)) && texto(sp.desde) <= hasta ? texto(sp.desde) : sumarDias(hasta, -6);
  const resultado = (["fuera", "visto"] as const).find((r) => r === sp.resultado) ?? "";
  const filtros: Filtros = { desde, hasta, plantilla: texto(sp.plantilla), resultado, q: texto(sp.q).slice(0, 80) };
  const gestiona = sesion.rol !== "OPERARIO";
  const vista = sp.vista === "mios" || sp.vista === "equipo" ? sp.vista : gestiona ? "equipo" : "mios";

  const [registros, plantillas, delPeriodo] = await Promise.all([
    listarRegistros({
      desde,
      hasta,
      plantillaId: filtros.plantilla || undefined,
      soloFueraDeRango: resultado === "fuera" || undefined,
      soloPendientesVistoBueno: resultado === "visto" || undefined,
      busqueda: filtros.q || undefined,
    }),
    listarPlantillas(),
    gestiona ? listarRegistros({ desde, hasta }) : Promise.resolve([]),
  ]);

  // TODO(antigravity): filtrar "Míos" por usuario en el servidor; hoy el resumen solo trae el nombre del firmante.
  const mios = registros.filter((r) => r.firmanteNombre === sesion.nombre);
  const formularios = plantillas.map((p) => {
    const suyos = delPeriodo.filter((r) => r.plantillaId === p.id || r.plantillaCodigo === p.codigo);
    return { id: p.id, nombre: p.nombre, cantidad: suyos.length, fotos: suyos.reduce((s, r) => s + r.cantidadEvidencias, 0) };
  });
  const periodo = desde === sumarDias(hasta, -6) && hasta === hoy ? "en los últimos 7 días" : "en este periodo";

  return (
    <main className="flex flex-col gap-4">
      {/* Celular · M14 */}
      <div className="flex flex-col gap-4 lg:hidden">
        <TituloGrande titulo="Registros" />
        <div className="flex flex-col gap-5 px-4">
          <SegmentoEnlaces
            etiqueta="Qué registros ver"
            opciones={[
              { href: urlRegistros({ ...filtros, vista: "mios" }), texto: "Míos", activo: vista === "mios" },
              { href: urlRegistros({ ...filtros, vista: "equipo" }), texto: "De todo el equipo", activo: vista === "equipo" },
            ]}
          />
          {gestiona ? (
            <Lista>
              <Atajo href="/registros/evidencias" icono="camera" texto="Evidencias de hoy" />
              <Atajo href="/registros/expediente" icono="file" texto="Expediente PDF para inspección" />
            </Lista>
          ) : null}
          <ListaRegistrosMovil
            registros={vista === "mios" ? mios : registros}
            vacio={vista === "mios" ? `No firmaste registros ${periodo}.` : `No hay registros firmados ${periodo}.`}
          />
        </div>
      </div>

      {/* Web · W5 */}
      <div className="hidden flex-col gap-4 lg:flex">
        <header className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <h1 className="text-large-title">Registros</h1>
        </header>
        <FiltrosRegistros filtros={filtros} plantillas={plantillas.map((p) => ({ id: p.id, nombre: p.nombre }))} />
        <div className={gestiona ? "grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]" : ""}>
          <TablaRegistros registros={registros} vacio={`No hay registros con estos filtros ${periodo}.`} />
          {gestiona ? <PanelExpediente desde={desde} hasta={hasta} formularios={formularios} className="xl:sticky xl:top-6" /> : null}
        </div>
      </div>
    </main>
  );
}

function Atajo({ href, icono, texto }: { href: string; icono: "camera" | "file"; texto: string }) {
  return (
    <Link href={href} className="relative flex h-12 items-center gap-3 px-4 transition-colors duration-150 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-12 not-first:before:h-px not-first:before:bg-line active:bg-sunken">
      <Icono nombre={icono} tamano={20} className="text-brand" />
      <span className="flex-1 text-body">{texto}</span>
      <Icono nombre="chevron-right" tamano={16} className="text-fg-tertiary" />
    </Link>
  );
}

function Esqueleto() {
  return (
    <div className="flex animate-pulse flex-col gap-4 px-4 pt-1 lg:px-0" aria-busy>
      <div className="h-10 w-40 rounded-md bg-sunken" />
      <div className="h-8 rounded-sm bg-sunken lg:w-96" />
      <div className="h-96 rounded-lg bg-surface" />
    </div>
  );
}
