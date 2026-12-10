"use client";

import { useId } from "react";
import { cn } from "./cn";

type Opcion<T extends string> = { valor: T; etiqueta: string };

type Props<T extends string> = {
  etiqueta: string;
  opciones: readonly Opcion<T>[];
  valor: T;
  onCambiar: (valor: T) => void;
  /** `hundido` sobre una tarjeta blanca (W6); `fondo` sobre el gris de la página. */
  sobre?: "fondo" | "hundido";
};

/** Figma: "control segmentado" (Rol: Operario | Supervisor | Dueño). Radios nativos: flechas y Tab funcionan solos. */
export function ControlSegmentado<T extends string>({ etiqueta, opciones, valor, onCambiar, sobre = "hundido" }: Props<T>) {
  const nombre = useId();
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 px-1 text-subheadline-strong">{etiqueta}</legend>
      <div className={cn("flex rounded-sm p-0.5", sobre === "hundido" ? "bg-sunken" : "bg-line")}>
        {opciones.map((o) => (
          <label
            key={o.valor}
            className={cn(
              "relative flex h-8 flex-1 cursor-pointer items-center justify-center rounded-[7px] text-subheadline transition-[background-color,box-shadow] duration-150 ease-out",
              "has-focus-visible:outline-2 has-focus-visible:outline-brand",
              valor === o.valor ? "bg-surface font-semibold shadow-[0_1px_3px_rgb(0_0_0/0.12)]" : "text-fg",
            )}
          >
            <input
              type="radio"
              name={nombre}
              value={o.valor}
              checked={valor === o.valor}
              onChange={() => onCambiar(o.valor)}
              className="sr-only"
            />
            {o.etiqueta}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
