import { cn } from "./cn";

/**
 * Figma: "barra inferior (material)". Acción principal fija abajo ("Firmar y enviar").
 * La pantalla que la usa debe dejar espacio abajo (pb-36 aprox.) para que no tape el contenido.
 */
export function BarraInferior({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("fixed inset-x-0 bottom-0 z-30 border-t border-line material", className)}>
      <div className="mx-auto flex max-w-[600px] flex-col gap-2.5 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)]">{children}</div>
    </div>
  );
}
