import { cn } from "./cn";
import { Icono, type NombreIcono } from "./icono";

const tonos = {
  alerta: { caja: "bg-warn-soft", icono: "text-warn", nombre: "alert" },
  info: { caja: "bg-info-soft", icono: "text-info", nombre: "bell" },
  peligro: { caja: "bg-danger-soft", icono: "text-danger", nombre: "alert" },
  ok: { caja: "bg-ok-soft", icono: "text-ok", nombre: "check" },
} as const satisfies Record<string, { caja: string; icono: string; nombre: NombreIcono }>;

/** Figma: caja de aviso ("Sin señal en esta zona", "Se avisó a…"). Ícono, título en negrita y explicación. */
export function Aviso({
  tono = "info",
  icono,
  titulo,
  children,
  className,
}: {
  tono?: keyof typeof tonos;
  icono?: NombreIcono;
  titulo: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const t = tonos[tono];
  return (
    <div role={tono === "peligro" ? "alert" : "status"} className={cn("flex gap-3 rounded-lg p-4", t.caja, className)}>
      <Icono nombre={icono ?? t.nombre} tamano={20} className={cn("mt-px shrink-0", t.icono)} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-subheadline-strong">{titulo}</p>
        {children ? <div className="text-footnote text-fg-secondary text-pretty">{children}</div> : null}
      </div>
    </div>
  );
}
