import type { Metadata } from "next";
import { Suspense } from "react";
import { listarPlantillas } from "@/features/registros/api/consultas";
import type { PlantillaResumenDTO } from "@/features/registros/api/tipos";
import { requireSesion } from "@/shared/auth";
import { Aviso, EtiquetaEstado, Icono, iconoSeguro } from "@/shared/ui";

export const metadata: Metadata = { title: "Formularios" };

const FRECUENCIA: Record<PlantillaResumenDTO["frecuencia"], string> = {
  DIARIA: "Diario",
  POR_TURNO: "Por turno",
  SEMANAL: "Semanal",
  A_DEMANDA: "Cada vez que ocurre",
};

const frecuencia = (p: PlantillaResumenDTO) => (p.horarios.length ? `${FRECUENCIA[p.frecuencia]} · ${p.horarios.join(" · ")}` : FRECUENCIA[p.frecuencia]);
const estado = (p: PlantillaResumenDTO) =>
  !p.activa ? { tono: "neutral" as const, texto: "Inactivo" } : p.bloqueadaPorNorma ? { tono: "marca" as const, texto: "Base de la norma" } : { tono: "ok" as const, texto: "Publicado" };

/** W9 · Formularios (plantillas) que usa la empresa. Por ahora solo lectura: el constructor llega después del piloto. */
export default function Pagina() {
  return (
    <Suspense fallback={<div className="mx-4 h-96 animate-pulse rounded-lg bg-surface lg:mx-0" aria-busy />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const plantillas = await listarPlantillas();
  return (
    <main className="flex flex-col gap-4 px-4 lg:px-0">
      <h1 className="pt-1 text-large-title">Formularios</h1>
      <Aviso tono="info" icono="lock" titulo="Las plantillas base siguen la norma y están bloqueadas">
        Cada cambio crea una nueva versión; los registros ya firmados conservan la versión con la que se llenaron. Duplicar y adaptar formularios llega después del piloto.
      </Aviso>

      {/* Celular */}
      <ul className="flex flex-col overflow-hidden rounded-lg bg-surface lg:hidden">
        {plantillas.map((p) => (
          <li key={p.id} className="flex items-start gap-3 px-4 py-3 not-first:border-t not-first:border-line">
            <span className="mt-0.5 flex size-[34px] shrink-0 items-center justify-center rounded-[9px] bg-brand text-on-brand">
              <Icono nombre={iconoSeguro(p.icono)} tamano={19} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-body">{p.nombre}</p>
              <p className="text-footnote text-fg-secondary">
                {p.codigo} · v{p.version} · {frecuencia(p)}
              </p>
            </div>
            <EtiquetaEstado tono={estado(p).tono}>{estado(p).texto}</EtiquetaEstado>
          </li>
        ))}
      </ul>

      {/* Web */}
      <div className="hidden overflow-x-auto rounded-lg bg-surface lg:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line text-footnote text-fg-secondary">
              <th className="py-2.5 pr-3 pl-4 font-normal">Formulario</th>
              <th className="px-3 py-2.5 font-normal">Base / norma</th>
              <th className="px-3 py-2.5 font-normal">Versión</th>
              <th className="px-3 py-2.5 font-normal">Frecuencia</th>
              <th className="px-3 py-2.5 font-normal">Foto</th>
              <th className="py-2.5 pr-4 font-normal">Estado</th>
            </tr>
          </thead>
          <tbody>
            {plantillas.map((p) => (
              <tr key={p.id} className="border-b border-line last:border-b-0">
                <td className="py-3 pr-3 pl-4">
                  <p className="text-subheadline-strong">{p.nombre}</p>
                  <p className="max-w-sm text-footnote text-fg-secondary">{p.descripcion}</p>
                </td>
                <td className="px-3 py-3 text-subheadline">
                  {p.codigo}
                  {p.norma ? <span className="text-fg-secondary"> · {p.norma}</span> : null}
                </td>
                <td className="px-3 py-3 text-subheadline tabular-nums">v{p.version}</td>
                <td className="px-3 py-3 text-subheadline">{frecuencia(p)}</td>
                <td className="px-3 py-3 text-subheadline text-fg-secondary">{p.fotoObligatoria ? "Obligatoria" : "—"}</td>
                <td className="py-3 pr-4">
                  <EtiquetaEstado tono={estado(p).tono}>{estado(p).texto}</EtiquetaEstado>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
