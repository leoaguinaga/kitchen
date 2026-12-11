import Link from "next/link";
import { cn } from "./cn";

/**
 * Figma: control segmentado de pantalla ("Míos | De todo el equipo", "Hoy | Semana | Mes").
 * Cada opción es un enlace (cambia la URL), así funciona en páginas del servidor y se puede compartir.
 */
export function SegmentoEnlaces({
  etiqueta,
  opciones,
  className,
}: {
  etiqueta: string;
  opciones: readonly { href: string; texto: string; activo: boolean }[];
  className?: string;
}) {
  return (
    <nav aria-label={etiqueta} className={cn("flex rounded-sm bg-line p-0.5", className)}>
      {opciones.map((o) => (
        <Link
          key={o.href}
          href={o.href}
          replace
          scroll={false}
          aria-current={o.activo ? "page" : undefined}
          className={cn(
            "flex h-8 flex-1 items-center justify-center rounded-[7px] text-subheadline transition-[background-color,box-shadow] duration-150 ease-out",
            o.activo ? "bg-surface font-semibold shadow-[0_1px_3px_rgb(0_0_0/0.12)]" : "text-fg active:bg-sunken",
          )}
        >
          {o.texto}
        </Link>
      ))}
    </nav>
  );
}
