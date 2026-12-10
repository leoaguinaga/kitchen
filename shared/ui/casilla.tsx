import { cn } from "./cn";
import { Icono } from "./icono";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "className"> & {
  children: React.ReactNode;
};

/** Casilla de verificación con texto ("Leí y acepto…", M8). Checkbox nativo. */
export function Casilla({ children, id, ...resto }: Props) {
  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-2.5">
      <span className="relative inline-flex shrink-0">
        <input id={id} type="checkbox" className="peer sr-only" {...resto} />
        <span
          aria-hidden
          className={cn(
            "flex size-[22px] items-center justify-center rounded-[6px] border-[1.5px] border-line-strong bg-surface text-transparent",
            "transition-colors duration-150 ease-out peer-checked:border-brand peer-checked:bg-brand peer-checked:text-on-brand",
            "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand",
          )}
        >
          <Icono nombre="check" tamano={15} />
        </span>
      </span>
      <span className="text-subheadline">{children}</span>
    </label>
  );
}
