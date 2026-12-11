import Link from "next/link";
import { CeldaTarea, EtiquetaEstado, Icono, Lista, SeccionLista, cn, type NombreIcono } from "@/shared/ui";
import type { CategoriaPlantilla, RegistroResumenDTO } from "../api/tipos";
import { agruparPorDia, diaCorto, hora, nombreDia, resultadoRegistro } from "./formato";

export const ICONO_CATEGORIA: Record<CategoriaPlantilla, NombreIcono> = {
  TEMPERATURAS: "thermometer",
  RECEPCION: "truck",
  LIMPIEZA: "sparkles",
  HIGIENE_PERSONAL: "user-check",
  COCCION_PCC: "flame",
  OTRO: "clipboard",
};

function lugar(r: RegistroResumenDTO): string | null {
  if (r.equipoNombre && r.titulo.includes(r.equipoNombre)) return r.areaNombre;
  if (r.areaNombre && r.titulo.includes(r.areaNombre)) return r.equipoNombre;
  if (r.equipoNombre && r.areaNombre) return `${r.areaNombre} · ${r.equipoNombre}`;
  return r.equipoNombre ?? r.areaNombre;
}

/** M14 · Historial en el celular, agrupado por día ("Hoy", "Ayer", …). */
export function ListaRegistrosMovil({ registros, vacio }: { registros: readonly RegistroResumenDTO[]; vacio: string }) {
  if (registros.length === 0) return <SinRegistros texto={vacio} />;
  return (
    <div className="flex flex-col gap-6">
      {agruparPorDia(registros).map((g) => (
        <SeccionLista key={g.fecha} titulo={nombreDia(g.fecha)} accesorio={g.items.length}>
          <Lista>
            {g.items.map((r) => {
              const res = resultadoRegistro(r);
              const extra = r.cantidadEvidencias > 0 ? `${r.cantidadEvidencias} ${r.cantidadEvidencias === 1 ? "foto" : "fotos"}` : null;
              return (
                <CeldaTarea
                  key={r.id}
                  icono={ICONO_CATEGORIA[r.categoria]}
                  titulo={r.titulo}
                  subtitulo={[hora(r.firmadoEn), lugar(r) ?? extra].filter(Boolean).join(" · ")}
                  estado={res}
                  href={`/registros/${r.id}`}
                />
              );
            })}
          </Lista>
        </SeccionLista>
      ))}
    </div>
  );
}

/** W5 · Tabla de registros en la web. */
export function TablaRegistros({ registros, vacio }: { registros: readonly RegistroResumenDTO[]; vacio: string }) {
  if (registros.length === 0) return <SinRegistros texto={vacio} />;
  return (
    <div className="overflow-x-auto rounded-lg bg-surface">
      <table className="w-full min-w-[760px] border-collapse text-left">
        <thead>
          <tr className="border-b border-line text-footnote text-fg-secondary">
            <th className="py-2.5 pr-3 pl-4 font-normal">Fecha y hora</th>
            <th className="px-3 py-2.5 font-normal">Formulario</th>
            <th className="px-3 py-2.5 font-normal">Área / equipo</th>
            <th className="px-3 py-2.5 font-normal">Firmó</th>
            <th className="px-3 py-2.5 font-normal">Resultado</th>
            <th className="py-2.5 pr-4 font-normal">
              <span className="sr-only">Sellado</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {registros.map((r) => {
            const res = resultadoRegistro(r);
            return (
              <tr key={r.id} className="group relative border-b border-line last:border-b-0 hover:bg-canvas">
                <td className="py-3 pr-3 pl-4 text-subheadline whitespace-nowrap text-fg-secondary tabular-nums">
                  {diaCorto(r.firmadoEn)} · {hora(r.firmadoEn)}
                </td>
                <td className="max-w-[260px] px-3 py-3">
                  <Link href={`/registros/${r.id}`} className="flex items-center gap-2.5 after:absolute after:inset-0 after:content-['']">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-[7px] bg-sunken text-fg">
                      <Icono nombre={ICONO_CATEGORIA[r.categoria]} tamano={16} />
                    </span>
                    <span className="truncate text-subheadline-strong">{r.titulo}</span>
                  </Link>
                </td>
                <td className="max-w-[200px] px-3 py-3 text-subheadline text-fg-secondary">{lugar(r) ?? "—"}</td>
                <td className="px-3 py-3 text-subheadline whitespace-nowrap">{r.firmanteNombre}</td>
                <td className="px-3 py-3">
                  <EtiquetaEstado tono={res.tono}>{res.texto}</EtiquetaEstado>
                </td>
                <td className="py-3 pr-4 text-ok">
                  <Icono nombre="lock" tamano={15} etiqueta={`Sellado · ${r.codigoVerificacion}`} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function SinRegistros({ texto, className }: { texto: string; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-2 rounded-lg bg-surface px-6 py-10 text-center", className)}>
      <span className="flex size-11 items-center justify-center rounded-md bg-brand-soft text-brand">
        <Icono nombre="clipboard" />
      </span>
      <p className="text-headline">Sin registros</p>
      <p className="text-subheadline text-fg-secondary text-balance">{texto}</p>
    </div>
  );
}
