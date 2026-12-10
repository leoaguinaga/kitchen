"use client";

import { useEffect, useId, useRef } from "react";
import { BotonIcono } from "./boton";

type Props = {
  abierta: boolean;
  onCerrar: () => void;
  titulo: string;
  children: React.ReactNode;
};

/**
 * Figma: "hoja de firma". Hoja modal que sube desde abajo.
 * Usa <dialog> nativo: atrapa el foco, cierra con Escape y deja inerte el resto de la página.
 */
export function Hoja({ abierta, onCerrar, titulo, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) d.showModal();
    if (!abierta && d.open) d.close();
  }, [abierta]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => {
        // Toque en el fondo atenuado.
        if (e.target === e.currentTarget) onCerrar();
      }}
      className={[
        "mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-xl bg-surface p-0 text-fg shadow-sheet",
        "translate-y-full open:translate-y-0 starting:open:translate-y-full",
        "transition-[translate,display,overlay] transition-discrete duration-500 ease-drawer",
        "backdrop:bg-dim backdrop:opacity-0 open:backdrop:opacity-100 starting:open:backdrop:opacity-0",
        "backdrop:transition-[opacity,display,overlay] backdrop:transition-discrete backdrop:duration-500",
        "motion-reduce:transition-none motion-reduce:backdrop:transition-none",
      ].join(" ")}
    >
      <div className="flex flex-col gap-[18px] px-5 pt-2 pb-[max(env(safe-area-inset-bottom),34px)]">
        <div className="mx-auto h-[5px] w-9 rounded-full bg-line-strong" aria-hidden />
        <div className="flex items-center justify-between">
          <span className="size-[30px]" aria-hidden />
          <h2 id={idTitulo} className="text-headline">
            {titulo}
          </h2>
          <BotonIcono icono="x" etiqueta="Cerrar" tamano={30} onClick={onCerrar} />
        </div>
        {children}
      </div>
    </dialog>
  );
}
