import { cn } from "./cn";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "className" | "role"> & {
  etiqueta: string;
};

/** Interruptor tipo iOS ("Mantener sesión en este equipo"). Es un checkbox nativo con rol de switch. */
export function Interruptor({ etiqueta, id, ...resto }: Props) {
  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
      <span className="text-subheadline">{etiqueta}</span>
      <span className="relative inline-flex shrink-0">
        <input id={id} type="checkbox" role="switch" className="peer sr-only" {...resto} />
        <span
          aria-hidden
          className={cn(
            "h-[31px] w-[51px] rounded-full bg-line-strong transition-colors duration-200 ease-out",
            "peer-checked:bg-ok peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand",
            "peer-disabled:opacity-40",
          )}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute top-0.5 left-0.5 size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.15),0_1px_1px_rgb(0_0_0/0.06)] transition-transform duration-200 ease-out peer-checked:translate-x-5 motion-reduce:transition-none"
        />
      </span>
    </label>
  );
}
