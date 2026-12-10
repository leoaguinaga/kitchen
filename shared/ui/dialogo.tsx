"use client";

import { useEffect, useId, useRef } from "react";
import { BotonIcono } from "./boton";

type Props = {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  /** Línea bajo el título ("Rosa Paredes · Operaria · DNI 45128730"). */
  subtitulo?: string;
  children: React.ReactNode;
  /** Botones al pie, alineados a la derecha. */
  pie?: React.ReactNode;
};

/**
 * Figma W10: diálogo centrado de la web (520 px). En pantallas angostas ocupa el ancho con 16 px de margen.
 * Usa <dialog> nativo: atrapa el foco, cierra con Escape y deja inerte el resto de la página.
 */
export function Dialogo({ abierto, onCerrar, titulo, subtitulo, children, pie }: Props) {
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
        "m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[520px] overflow-y-auto rounded-lg bg-surface p-0 text-fg shadow-sheet",
        "scale-100 opacity-100 starting:open:scale-[0.96] starting:open:opacity-0 not-open:scale-[0.96] not-open:opacity-0",
        "transition-[scale,opacity,display,overlay] transition-discrete duration-200 ease-out",
        "backdrop:bg-dim backdrop:opacity-0 open:backdrop:opacity-100 starting:open:backdrop:opacity-0",
        "backdrop:transition-[opacity,display,overlay] backdrop:transition-discrete backdrop:duration-200",
        "motion-reduce:transition-none motion-reduce:backdrop:transition-none",
      ].join(" ")}
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={idTitulo} className="text-title-2">
              {titulo}
            </h2>
            {subtitulo ? <p className="mt-0.5 text-subheadline text-fg-secondary">{subtitulo}</p> : null}
          </div>
          <BotonIcono icono="x" etiqueta="Cerrar" tamano={30} onClick={onCerrar} />
        </div>
        {children}
        {pie ? <div className="flex flex-wrap justify-end gap-3">{pie}</div> : null}
      </div>
    </dialog>
  );
}
