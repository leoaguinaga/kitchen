import { cn } from "./cn";

/** Lista agrupada: tarjeta de bordes redondeados con celdas separadas por una línea fina. */
export function Lista({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("overflow-hidden rounded-lg bg-surface", className)}>{children}</div>;
}

/** Título de sección sobre una lista ("Atrasado 1", "Acción correctiva · Obligatoria"). */
export function SeccionLista({
  titulo,
  accesorio,
  children,
  id,
}: {
  titulo: string;
  accesorio?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}) {
  const idTitulo = id ? `${id}-titulo` : undefined;
  return (
    <section className="flex flex-col gap-2" aria-labelledby={idTitulo}>
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 id={idTitulo} className="text-title-3">
          {titulo}
        </h2>
        {typeof accesorio === "string" || typeof accesorio === "number" ? (
          <span className="text-subheadline text-fg-secondary tabular-nums">{accesorio}</span>
        ) : (
          accesorio
        )}
      </div>
      {children}
    </section>
  );
}

/** Línea entre celdas, con sangría a la izquierda como en iOS. Se aplica a partir de la segunda celda. */
export const separadorCelda = (sangria: "icono" | "texto") =>
  cn(
    "relative not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:h-px not-first:before:bg-line not-first:before:content-['']",
    sangria === "icono" ? "not-first:before:left-[62px]" : "not-first:before:left-4",
  );
