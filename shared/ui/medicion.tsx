import { cn } from "./cn";
import { Icono } from "./icono";

type Props = {
  etiqueta: string;
  /** El número, o un campo de entrada cuando se está registrando. */
  valor: React.ReactNode;
  unidad?: string;
  ayuda?: string;
  fueraDeRango?: boolean;
  /** Para enlazar un <input> interno con su etiqueta. */
  idCampo?: string;
};

/** Figma: "Medición" (Normal / Fuera de rango). */
export function Medicion({ etiqueta, valor, unidad, ayuda, fueraDeRango, idCampo }: Props) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-lg px-4 py-3.5 transition-colors duration-200 ease-out",
        fueraDeRango ? "bg-danger-soft text-danger outline-[1.5px] -outline-offset-[1.5px] outline-danger outline-solid" : "bg-surface",
      )}
    >
      <label htmlFor={idCampo} className={cn("text-subheadline", !fueraDeRango && "text-fg-secondary")}>
        {etiqueta}
      </label>
      <div className="flex items-baseline gap-1">
        <span className="text-data-lg tabular-nums">{valor}</span>
        {unidad ? <span className={cn("text-title-3 font-normal", !fueraDeRango && "text-fg-secondary")}>{unidad}</span> : null}
      </div>
      {ayuda ? (
        <div className={cn("flex items-center gap-1.5 text-footnote", fueraDeRango ? "" : "text-fg-secondary")} aria-live="polite">
          <Icono nombre={fueraDeRango ? "alert" : "check"} tamano={15} className={fueraDeRango ? "" : "text-ok"} />
          <span>{ayuda}</span>
        </div>
      ) : null}
    </div>
  );
}
