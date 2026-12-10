import Link from "next/link";
import { cn } from "./cn";
import { Icono, type NombreIcono } from "./icono";

export type EstiloBoton = "relleno" | "tintado" | "gris" | "destructivo" | "simple";
export type TamanoBoton = "grande" | "mediano";

const estilos: Record<EstiloBoton, string> = {
  relleno: "bg-brand text-on-brand hover:bg-brand-hover",
  tintado: "bg-brand-soft text-brand",
  gris: "bg-sunken text-fg",
  destructivo: "bg-danger text-on-brand",
  simple: "text-brand",
};

const tamanos: Record<TamanoBoton, string> = {
  grande: "h-[52px] rounded-md px-[22px] text-headline",
  mediano: "h-9 rounded-full px-3.5 text-subheadline-strong",
};

type Base = {
  estilo?: EstiloBoton;
  tamano?: TamanoBoton;
  /** Ocupa todo el ancho (botón principal en la barra inferior). */
  completo?: boolean;
  icono?: NombreIcono;
  children: React.ReactNode;
  className?: string;
};

type ComoBoton = Base & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof Base> & { href?: undefined };
type ComoEnlace = Base & { href: string; prefetch?: boolean };

export function clasesBoton({ estilo = "relleno", tamano = "grande", completo }: Pick<Base, "estilo" | "tamano" | "completo">) {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap",
    "transition-[transform,background-color,opacity] duration-150 ease-out active:scale-[0.97]",
    "disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40",
    "motion-reduce:transition-none motion-reduce:active:scale-100",
    estilos[estilo],
    tamanos[tamano],
    completo && "w-full",
  );
}

/** Figma: "Botón" (Estilo × Tamaño). Con `href` se dibuja como enlace. */
export function Boton(props: ComoBoton | ComoEnlace) {
  const { estilo, tamano, completo, icono, children, className } = props;
  const clases = cn(clasesBoton({ estilo, tamano, completo }), className);
  const contenido = (
    <>
      {icono ? <Icono nombre={icono} tamano={tamano === "mediano" ? 16 : 20} /> : null}
      {children}
    </>
  );

  if (props.href !== undefined) {
    return (
      <Link href={props.href} prefetch={props.prefetch} className={clases}>
        {contenido}
      </Link>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { estilo: _e, tamano: _t, completo: _c, icono: _i, children: _ch, className: _cl, type = "button", ...resto } = props;
  return (
    <button type={type} className={clases} {...resto}>
      {contenido}
    </button>
  );
}

/** Botón redondo solo con ícono (más opciones, cerrar). Figma: 36 px en la barra de navegación, 30 px en la hoja. */
export function BotonIcono({
  icono,
  etiqueta,
  tamano = 36,
  className,
  ...resto
}: { icono: NombreIcono; etiqueta: string; tamano?: 30 | 36 } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-sunken text-fg-secondary",
        "transition-transform duration-150 ease-out active:scale-[0.94] motion-reduce:transition-none",
        // Área táctil mínima de 44 px aunque el círculo sea más chico.
        "relative after:absolute after:-inset-1.5 after:content-['']",
        tamano === 36 ? "size-9" : "size-[30px]",
        className,
      )}
      {...resto}
    >
      <Icono nombre={icono} tamano={tamano === 36 ? 20 : 16} />
    </button>
  );
}
