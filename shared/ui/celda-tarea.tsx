import Link from "next/link";
import { cn } from "./cn";
import { EtiquetaEstado, type Tono } from "./etiqueta-estado";
import { Icono, type NombreIcono } from "./icono";
import { separadorCelda } from "./lista";

type Props = {
  titulo: string;
  subtitulo?: string;
  icono: NombreIcono;
  estado?: { tono: Tono; texto: string };
  href?: string;
};

/** Figma: "Celda/Tarea". Va dentro de <Lista>. */
export function CeldaTarea({ titulo, subtitulo, icono, estado, href }: Props) {
  const contenido = (
    <>
      <span className="flex size-[34px] shrink-0 items-center justify-center rounded-[9px] bg-brand text-on-brand">
        <Icono nombre={icono} tamano={19} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="truncate text-body">{titulo}</span>
        {subtitulo ? <span className="truncate text-subheadline text-fg-secondary">{subtitulo}</span> : null}
      </span>
      {estado ? <EtiquetaEstado tono={estado.tono}>{estado.texto}</EtiquetaEstado> : null}
      {href ? <Icono nombre="chevron-right" tamano={16} className="shrink-0 text-fg-tertiary" /> : null}
    </>
  );
  const clases = cn(
    "flex min-h-[65px] items-center gap-3 bg-surface py-[11px] pr-3.5 pl-4",
    separadorCelda("icono"),
    href && "transition-colors duration-150 active:bg-sunken",
  );
  return href ? (
    <Link href={href} className={clases}>
      {contenido}
    </Link>
  ) : (
    <div className={clases}>{contenido}</div>
  );
}
