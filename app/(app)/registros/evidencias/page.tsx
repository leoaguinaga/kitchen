/* eslint-disable @next/next/no-img-element -- fotos firmadas desde R2 con URL temporal. */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listarGaleriaEvidencias } from "@/features/registros/api/consultas";
import type { EvidenciaGaleriaDTO } from "@/features/registros/api/tipos";
import { fechaLarga, fechaLima, hora } from "@/features/registros/ui/formato";
import { SinRegistros } from "@/features/registros/ui/lista-registros";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion, SegmentoEnlaces, cn } from "@/shared/ui";

export const metadata: Metadata = { title: "Evidencias de hoy" };

/** M18 · Evidencias de hoy, agrupadas por registro. Tocar una foto abre su registro. */
export default function Pagina({ searchParams }: PageProps<"/registros/evidencias">) {
  return (
    <div className="flex flex-col">
      <BarraNavegacion atras={{ href: "/hoy", etiqueta: "Resumen" }} />
      <Suspense fallback={<div className="mx-4 h-96 animate-pulse rounded-lg bg-surface lg:mx-0" aria-busy />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Contenido({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const alerta = sp.filtro === "alerta";
  const hoy = fechaLima();
  const fotos = await listarGaleriaEvidencias({ desde: hoy, hasta: hoy, soloFueraDeRango: alerta || undefined });
  const grupos = new Map<string, EvidenciaGaleriaDTO[]>();
  for (const f of fotos) grupos.set(f.registroId, [...(grupos.get(f.registroId) ?? []), f]);

  return (
    <main className="flex flex-col gap-4 px-4 lg:px-0">
      <header className="flex flex-col gap-1">
        <h1 className="text-large-title">Evidencias de hoy</h1>
        <p className="text-subheadline text-fg-secondary">
          {fotos.length} {fotos.length === 1 ? "foto" : "fotos"} · {fechaLarga(hoy).toLowerCase()}. Toca una foto para ver su registro.
        </p>
      </header>
      <SegmentoEnlaces
        etiqueta="Filtro"
        className="lg:max-w-sm"
        opciones={[
          { href: "/registros/evidencias", texto: "Todas", activo: !alerta },
          { href: "/registros/evidencias?filtro=alerta", texto: "Con alerta", activo: alerta },
        ]}
      />
      {grupos.size === 0 ? (
        <SinRegistros texto={alerta ? "Ninguna foto de hoy viene de un registro fuera de rango." : "Todavía no se tomaron fotos hoy."} />
      ) : (
        Array.from(grupos.values()).map((g) => (
          <section key={g[0].registroId} className="flex flex-col gap-2">
            <h2 className="px-1 text-subheadline-strong text-fg-secondary">
              {g[0].tituloRegistro} · {hora(g[0].tomadaEn)}
              <span className="font-normal"> · {g[0].firmanteNombre}</span>
            </h2>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {g.map((f) => (
                <li key={f.id}>
                  <Link href={`/registros/${f.registroId}`} className="relative block aspect-square overflow-hidden rounded-md bg-sunken">
                    <img src={f.urlLectura} alt={`${f.tituloRegistro}, ${hora(f.tomadaEn)}`} loading="lazy" className="size-full object-cover" />
                    <span className={cn("absolute inset-x-0 bottom-0 py-0.5 text-center text-caption text-white tabular-nums", f.fueraDeRango ? "bg-danger/80" : "bg-black/45")}>{hora(f.tomadaEn)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </main>
  );
}
