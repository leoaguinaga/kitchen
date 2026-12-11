"use client";

import { useEffect, useId, useRef } from "react";
import { BotonIcono } from "./boton";

type Props = {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  /** Explicación corta bajo el título. */
  descripcion?: React.ReactNode;
  children: React.ReactNode;
  /** Botones fijos al pie, alineados a la derecha. */
  pie?: React.ReactNode;
};

/**
 * Figma W13: panel que entra por la derecha (460 px) sobre la página atenuada. En pantallas angostas ocupa todo el ancho.
 * <dialog> nativo: atrapa el foco, cierra con Escape y deja inerte el resto.
 */
export function PanelLateral({ abierto, onCerrar, titulo, descripcion, children, pie }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
      className={[
        "my-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-[460px] bg-surface p-0 text-fg shadow-sheet",
        "translate-x-0 starting:open:translate-x-full not-open:translate-x-full",
        "transition-[translate,display,overlay] transition-discrete duration-500 ease-drawer",
        "backdrop:bg-dim backdrop:opacity-0 open:backdrop:opacity-100 starting:open:backdrop:opacity-0",
        "backdrop:transition-[opacity,display,overlay] backdrop:transition-discrete backdrop:duration-500",
        "motion-reduce:transition-none motion-reduce:backdrop:transition-none",
      ].join(" ")}
    >
      <div className="flex h-full flex-col">
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id={idTitulo} className="text-title-2">
              {titulo}
            </h2>
            <BotonIcono icono="x" etiqueta="Cerrar" tamano={30} onClick={onCerrar} />
          </div>
          {descripcion ? <div className="-mt-2 text-footnote text-fg-secondary">{descripcion}</div> : null}
          {children}
        </div>
        {pie ? <div className="flex flex-wrap justify-end gap-3 px-6 pt-3 pb-[max(env(safe-area-inset-bottom),24px)]">{pie}</div> : null}
      </div>
    </dialog>
  );
}
