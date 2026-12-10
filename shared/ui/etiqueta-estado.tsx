import { cn } from "./cn";

export type Tono = "ok" | "pendiente" | "alerta" | "neutral" | "info" | "marca";

const tonos: Record<Tono, string> = {
  ok: "bg-ok-soft text-ok",
  pendiente: "bg-warn-soft text-warn",
  alerta: "bg-danger-soft text-danger",
  neutral: "bg-sunken text-fg-secondary",
  info: "bg-info-soft text-info",
  marca: "bg-brand-soft text-brand",
};

/** Figma: "Etiqueta de estado". */
export function EtiquetaEstado({ tono, children }: { tono: Tono; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex h-[22px] shrink-0 items-center gap-[5px] rounded-full pr-2.5 pl-[9px] text-caption whitespace-nowrap", tonos[tono])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {children}
    </span>
  );
}
