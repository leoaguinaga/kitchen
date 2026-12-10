"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "./cn";
import { Icono, type NombreIcono } from "./icono";

export type ItemNavegacion = { href: string; etiqueta: string; icono: NombreIcono };

function activo(ruta: string, href: string) {
  return ruta === href || ruta.startsWith(href + "/");
}

/** Figma: "Barra de pestañas". Flotante, de material translúcido, sobre el borde inferior del celular. */
export function BarraPestanas({ items, className, ocultarEn = [] }: { items: ItemNavegacion[]; className?: string; ocultarEn?: string[] }) {
  const ruta = usePathname();
  // En pantallas con su propia barra inferior ("Firmar y enviar") o de un solo paso, la barra de pestañas estorba.
  if (ocultarEn.some((prefijo) => ruta.startsWith(prefijo))) return null;
  return (
    <nav
      aria-label="Principal"
      className={cn(
        "fixed inset-x-4 bottom-[max(env(safe-area-inset-bottom),12px)] z-30 mx-auto flex max-w-[420px] rounded-[32px] border border-line p-1.5 material shadow-tabbar",
        className,
      )}
    >
      {items.map((item) => {
        const esActivo = activo(ruta, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={esActivo ? "page" : undefined}
            className={cn(
              "flex h-[53px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[26px] pt-[7px] pb-1.5 text-caption",
              "transition-[background-color,color,transform] duration-200 ease-out active:scale-[0.96] motion-reduce:transition-none",
              esActivo ? "bg-sunken text-brand" : "text-fg",
            )}
          >
            <Icono nombre={item.icono} tamano={22} />
            {item.etiqueta}
          </Link>
        );
      })}
    </nav>
  );
}

/** Figma: "Barra lateral/Ítem" (web). */
export function ItemBarraLateral({ href, etiqueta, icono }: ItemNavegacion) {
  const ruta = usePathname();
  const esActivo = activo(ruta, href);
  return (
    <Link
      href={href}
      aria-current={esActivo ? "page" : undefined}
      className={cn(
        "flex h-[34px] items-center gap-2.5 rounded-sm px-2.5 py-[7px] transition-colors duration-150 ease-out",
        esActivo ? "bg-brand-soft text-subheadline-strong text-brand" : "text-subheadline text-fg hover:bg-sunken",
      )}
    >
      <Icono nombre={icono} tamano={18} className={esActivo ? "" : "text-fg-secondary"} />
      {etiqueta}
    </Link>
  );
}
