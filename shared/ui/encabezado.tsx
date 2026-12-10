import Link from "next/link";
import { Icono } from "./icono";

/** Figma: "barra de navegación". Volver a la izquierda y una acción opcional a la derecha. */
export function BarraNavegacion({ atras, accion }: { atras?: { href: string; etiqueta: string }; accion?: React.ReactNode }) {
  return (
    <div className="flex h-12 items-center justify-between pt-1.5 pr-4 pb-1.5 pl-2">
      {atras ? (
        <Link href={atras.href} className="-my-2 flex items-center gap-0.5 py-2 pr-2 text-body text-brand transition-opacity duration-150 active:opacity-50">
          <Icono nombre="chevron-left" />
          {atras.etiqueta}
        </Link>
      ) : (
        <span />
      )}
      {accion}
    </div>
  );
}

/** Título grande de pantalla ("Hoy", "Temperatura de cámaras"), con línea previa y accesorio opcionales. */
export function TituloGrande({ antetitulo, titulo, accesorio, children }: { antetitulo?: string; titulo: string; accesorio?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex flex-col gap-2 px-4 pt-1 pb-2 lg:px-0">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {antetitulo ? <p className="text-subheadline-strong text-fg-secondary">{antetitulo}</p> : null}
          <h1 className="text-large-title text-balance">{titulo}</h1>
        </div>
        {accesorio}
      </div>
      {children}
    </header>
  );
}
