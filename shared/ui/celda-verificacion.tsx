import { cn } from "./cn";
import { separadorCelda } from "./lista";

type Props = {
  /** Nombre del campo en el formulario: se envía "si" o "no". */
  name: string;
  item: string;
  valor?: "si" | "no" | null;
  valorInicial?: "si" | "no";
  onCambio?: (valor: "si" | "no") => void;
  requerido?: boolean;
  deshabilitado?: boolean;
};

/**
 * Figma: "Celda/Verificación" (Cumple / No cumple / Sin responder).
 * Son radios nativos: funciona sin JavaScript y el valor llega en el FormData de la server action.
 */
export function CeldaVerificacion({ name, item, valor, valorInicial, onCambio, requerido, deshabilitado }: Props) {
  const controlado = valor !== undefined;
  const opcion = (v: "si" | "no", texto: string, activo: string) => (
    <label
      className={cn(
        "flex h-[30px] w-[46px] cursor-pointer items-center justify-center rounded-[7px] text-subheadline-strong text-fg-secondary",
        "transition-colors duration-150 ease-out has-checked:text-on-brand has-focus-visible:outline-2 has-focus-visible:outline-brand",
        activo,
      )}
    >
      <input
        type="radio"
        name={name}
        value={v}
        className="sr-only"
        required={requerido}
        disabled={deshabilitado}
        {...(controlado ? { checked: valor === v, onChange: () => onCambio?.(v) } : { defaultChecked: valorInicial === v, onChange: onCambio ? () => onCambio(v) : undefined })}
      />
      {texto}
    </label>
  );
  return (
    <fieldset className={cn("flex min-h-16 items-center gap-3 bg-surface py-2.5 pr-3 pl-4", separadorCelda("texto"))} disabled={deshabilitado}>
      <legend className="sr-only">{item}</legend>
      <span className="min-w-0 flex-1 text-body" aria-hidden>
        {item}
      </span>
      <span className="flex shrink-0 gap-0.5 rounded-[9px] bg-sunken p-0.5">
        {opcion("si", "Sí", "has-checked:bg-ok")}
        {opcion("no", "No", "has-checked:bg-danger")}
      </span>
    </fieldset>
  );
}
