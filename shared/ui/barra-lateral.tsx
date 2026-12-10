import Link from "next/link";
import { Avatar } from "./avatar";
import { Icono } from "./icono";
import { ItemBarraLateral, type ItemNavegacion } from "./navegacion";

export type SeccionBarraLateral = { titulo: string; items: ItemNavegacion[] };

type Props = {
  secciones: SeccionBarraLateral[];
  empresa?: string;
  /** Persona al pie; con `href`, lleva a su perfil. */
  usuario: { nombre: string; rol: string; href?: string };
  className?: string;
};

/** Figma: "barra lateral" de la web (W1–W18). Marca, secciones con sus ítems y la persona al pie. */
export function BarraLateral({ secciones, empresa, usuario, className }: Props) {
  return (
    <aside className={className}>
      <div className="sticky top-0 flex h-dvh w-[248px] flex-col overflow-y-auto bg-sunken px-3 pt-5 pb-4">
        <div className="flex items-center gap-2.5 px-2 pb-[18px]">
          <span className="flex size-[30px] shrink-0 items-center justify-center rounded-sm bg-brand text-on-brand">
            <Icono nombre="shield" tamano={18} />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-headline">Kitchen</span>
            {empresa ? <span className="truncate text-footnote text-fg-secondary">{empresa}</span> : null}
          </span>
        </div>
        <nav aria-label="Principal" className="flex flex-col gap-0.5">
          {secciones.map((s) => (
            <div key={s.titulo} className="flex flex-col gap-0.5">
              <p className="px-2.5 pt-3.5 pb-1.5 text-caption text-fg-tertiary">{s.titulo}</p>
              {s.items.map((item) => (
                <ItemBarraLateral key={item.href} {...item} />
              ))}
            </div>
          ))}
        </nav>
        <div className="mt-auto border-t border-line pt-2">
          {usuario.href ? (
            <Link href={usuario.href} className="flex items-center gap-2.5 rounded-sm px-2 py-1.5 transition-colors duration-150 hover:bg-line/60">
              <PieUsuario {...usuario} />
            </Link>
          ) : (
            <div className="flex items-center gap-2.5 px-2 py-1.5">
              <PieUsuario {...usuario} />
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

function PieUsuario({ nombre, rol }: { nombre: string; rol: string }) {
  return (
    <>
      <Avatar nombre={nombre} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-subheadline-strong">{nombre}</span>
        <span className="text-footnote text-fg-secondary">{rol}</span>
      </span>
    </>
  );
}
