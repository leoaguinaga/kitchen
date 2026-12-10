import { cn } from "./cn";

/**
 * Campos agrupados en una tarjeta, con la etiqueta dentro de la celda (L1, M6, M7).
 * `sobre="hundido"` cuando el grupo va dentro de otra tarjeta blanca (L2 web).
 */
export function GrupoCampos({ children, sobre = "fondo", className }: { children: React.ReactNode; sobre?: "fondo" | "hundido"; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-lg", sobre === "hundido" ? "bg-sunken" : "bg-surface", className)}>
      {children}
    </div>
  );
}

type PropsCampo = Omit<React.InputHTMLAttributes<HTMLInputElement>, "className"> & {
  etiqueta: string;
  id: string;
  invalido?: boolean;
};

export function CampoTexto({ etiqueta, id, invalido, ...resto }: PropsCampo) {
  return (
    <div
      className={cn(
        "relative flex flex-col gap-0.5 px-4 pt-2.5 pb-2",
        "not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-line not-first:before:content-['']",
        "focus-within:bg-brand-soft/40",
      )}
    >
      <label htmlFor={id} className={cn("text-footnote", invalido ? "text-danger" : "text-fg-secondary")}>
        {etiqueta}
      </label>
      <input
        id={id}
        aria-invalid={invalido || undefined}
        className="w-full bg-transparent text-body text-fg outline-none placeholder:text-fg-tertiary"
        {...resto}
      />
    </div>
  );
}

type PropsCampoSuelto = Omit<React.InputHTMLAttributes<HTMLInputElement>, "className"> & {
  etiqueta: string;
  id: string;
  /** Texto de error bajo el campo. */
  error?: string;
  /** Botón o texto a la derecha dentro del campo ("Mostrar"). */
  accesorio?: React.ReactNode;
  /** `hundido` dentro de una tarjeta blanca (formularios de la web, W6). */
  sobre?: "fondo" | "hundido";
  /** Texto de ayuda bajo el campo cuando no hay error. */
  ayuda?: string;
};

/** Campo con la etiqueta encima y caja propia (M6). */
export function CampoSuelto({ etiqueta, id, error, accesorio, sobre = "fondo", ayuda, ...resto }: PropsCampoSuelto) {
  const idError = error ? `${id}-error` : ayuda ? `${id}-ayuda` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="px-1 text-subheadline-strong">
        {etiqueta}
      </label>
      <div
        className={cn(
          "flex h-[50px] items-center gap-2 rounded-md border px-4 transition-colors duration-150",
          sobre === "hundido" ? "bg-sunken" : "bg-surface",
          error ? "border-danger" : "border-transparent focus-within:border-brand",
        )}
      >
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={idError}
          className="h-full min-w-0 flex-1 bg-transparent text-body text-fg outline-none placeholder:text-fg-tertiary"
          {...resto}
        />
        {accesorio}
      </div>
      {error ? (
        <p id={idError} className="px-1 text-footnote text-danger">
          {error}
        </p>
      ) : ayuda ? (
        <p id={idError} className="px-1 text-footnote text-fg-secondary">
          {ayuda}
        </p>
      ) : null}
    </div>
  );
}

type PropsSeleccion = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "className"> & {
  etiqueta: string;
  id: string;
  opciones: readonly { valor: string; etiqueta: string }[];
  sobre?: "fondo" | "hundido";
};

/** Lista desplegable con el mismo aspecto que CampoSuelto (Área, Tipo de equipo). Nativa: en el celular abre la rueda del sistema. */
export function CampoSeleccion({ etiqueta, id, opciones, sobre = "fondo", ...resto }: PropsSeleccion) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="px-1 text-subheadline-strong">
        {etiqueta}
      </label>
      <div
        className={cn(
          "relative flex h-[50px] items-center rounded-md border border-transparent transition-colors duration-150 focus-within:border-brand",
          sobre === "hundido" ? "bg-sunken" : "bg-surface",
        )}
      >
        <select id={id} className="h-full w-full appearance-none bg-transparent pr-10 pl-4 text-body text-fg outline-none" {...resto}>
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.etiqueta}
            </option>
          ))}
        </select>
        <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute right-4 size-4 text-fg-tertiary" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="m4 6 4 4 4-4" />
        </svg>
      </div>
    </div>
  );
}
