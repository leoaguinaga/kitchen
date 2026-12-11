"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icono, cn } from "@/shared/ui";
import { urlRegistros, type Filtros } from "./url-registros";

/** W5 · Barra de filtros: periodo, formulario y resultado. Cambia la URL; la página vuelve a consultar. */
export function FiltrosRegistros({ filtros, plantillas }: { filtros: Filtros; plantillas: readonly { id: string; nombre: string }[] }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const ir = (cambio: Partial<Filtros>) => iniciar(() => router.replace(urlRegistros({ ...filtros, ...cambio }), { scroll: false }));

  return (
    <div className={cn("flex flex-wrap items-center gap-2 transition-opacity", pendiente && "opacity-60")} aria-busy={pendiente}>
      <div className="flex h-9 items-center gap-1 rounded-full bg-surface pr-1.5 pl-3.5 text-subheadline shadow-[inset_0_0_0_1px_var(--color-line)]">
        <Icono nombre="calendar" tamano={15} className="text-fg-secondary" />
        <label className="sr-only" htmlFor="f-desde">
          Desde
        </label>
        <input id="f-desde" type="date" value={filtros.desde} max={filtros.hasta} onChange={(e) => e.target.value && ir({ desde: e.target.value })} className="bg-transparent tabular-nums outline-none" />
        <span className="text-fg-tertiary">–</span>
        <label className="sr-only" htmlFor="f-hasta">
          Hasta
        </label>
        <input id="f-hasta" type="date" value={filtros.hasta} min={filtros.desde} onChange={(e) => e.target.value && ir({ hasta: e.target.value })} className="bg-transparent tabular-nums outline-none" />
      </div>
      <Pastilla etiqueta="Formulario" valor={filtros.plantilla} onCambio={(plantilla) => ir({ plantilla })} opciones={[{ valor: "", texto: "Todos los formularios" }, ...plantillas.map((p) => ({ valor: p.id, texto: p.nombre }))]} />
      <Pastilla
        etiqueta="Resultado"
        valor={filtros.resultado}
        onCambio={(resultado) => ir({ resultado: resultado as Filtros["resultado"] })}
        opciones={[
          { valor: "", texto: "Todos los resultados" },
          { valor: "fuera", texto: "Fuera de rango" },
          { valor: "visto", texto: "Visto bueno pendiente" },
        ]}
      />
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          ir({ q: String(new FormData(e.currentTarget).get("q") ?? "").trim() });
        }}
        className="flex h-9 min-w-48 flex-1 items-center gap-2 rounded-full bg-surface px-3.5 text-fg-tertiary shadow-[inset_0_0_0_1px_var(--color-line)] has-focus-visible:outline-2 has-focus-visible:outline-brand"
      >
        <Icono nombre="search" tamano={15} />
        <label htmlFor="f-q" className="sr-only">
          Buscar registro
        </label>
        <input id="f-q" name="q" type="search" defaultValue={filtros.q} placeholder="Buscar por formulario o código" className="min-w-0 flex-1 bg-transparent text-subheadline text-fg outline-none placeholder:text-fg-tertiary" />
      </form>
    </div>
  );
}

function Pastilla({ etiqueta, valor, opciones, onCambio }: { etiqueta: string; valor: string; opciones: { valor: string; texto: string }[]; onCambio: (v: string) => void }) {
  return (
    <label className="relative flex h-9 items-center rounded-full bg-surface text-subheadline shadow-[inset_0_0_0_1px_var(--color-line)] has-focus-visible:outline-2 has-focus-visible:outline-brand">
      <span className="sr-only">{etiqueta}</span>
      <select value={valor} onChange={(e) => onCambio(e.target.value)} className="h-full max-w-[240px] appearance-none truncate bg-transparent pr-8 pl-3.5 outline-none">
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
      <Icono nombre="chevron-right" tamano={14} className="pointer-events-none absolute right-3 rotate-90 text-fg-tertiary" />
    </label>
  );
}
