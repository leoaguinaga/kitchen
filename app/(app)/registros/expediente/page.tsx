import type { Metadata } from "next";
import { Suspense } from "react";
import { listarPlantillas, listarRegistros } from "@/features/registros/api/consultas";
import { fechaLima, sumarDias } from "@/features/registros/ui/formato";
import { PanelExpediente } from "@/features/registros/ui/panel-expediente";
import { requireSesion } from "@/shared/auth";
import { BarraNavegacion, SegmentoEnlaces } from "@/shared/ui";

export const metadata: Metadata = { title: "Expediente PDF" };

const PERIODOS = { hoy: "Hoy", semana: "7 días", mes: "30 días" } as const;
type Periodo = keyof typeof PERIODOS;

/** M19 · Expediente PDF desde el celular. */
export default function Pagina({ searchParams }: PageProps<"/registros/expediente">) {
  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col">
      <BarraNavegacion atras={{ href: "/registros", etiqueta: "Registros" }} />
      <Suspense fallback={<div className="mx-4 h-96 animate-pulse rounded-lg bg-surface" aria-busy />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Contenido({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const periodo: Periodo = sp.periodo === "hoy" || sp.periodo === "mes" ? sp.periodo : "semana";
  const hasta = fechaLima();
  const desde = periodo === "hoy" ? hasta : sumarDias(hasta, periodo === "semana" ? -6 : -29);
  const [plantillas, registros] = await Promise.all([listarPlantillas(), listarRegistros({ desde, hasta })]);
  const formularios = plantillas.map((p) => {
    const suyos = registros.filter((r) => r.plantillaId === p.id || r.plantillaCodigo === p.codigo);
    return { id: p.id, nombre: p.nombre, cantidad: suyos.length, fotos: suyos.reduce((s, r) => s + r.cantidadEvidencias, 0) };
  });
  return (
    <main className="flex flex-col gap-4 px-4">
      <header className="flex flex-col gap-1">
        <h1 className="text-large-title">Expediente PDF</h1>
        <p className="text-subheadline text-fg-secondary">Para una inspección: el formato de registro en papel, con firmas y códigos de verificación.</p>
      </header>
      <SegmentoEnlaces
        etiqueta="Periodo"
        opciones={(Object.keys(PERIODOS) as Periodo[]).map((p) => ({ href: `/registros/expediente?periodo=${p}`, texto: PERIODOS[p], activo: p === periodo }))}
      />
      <PanelExpediente desde={desde} hasta={hasta} formularios={formularios} compartir sinEncabezado ayudaPeriodo="Para otro rango de fechas, usa Registros en la computadora." />
      <p className="text-center text-footnote text-fg-secondary">Se abre el menú del celular para enviarlo por WhatsApp o correo.</p>
    </main>
  );
}
