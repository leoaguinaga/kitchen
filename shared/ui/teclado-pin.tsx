"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "./cn";
import { Icono } from "./icono";

type Props = {
  longitud?: number;
  /** Se llama al completar los dígitos. */
  onCompletar: (pin: string) => void;
  /**
   * PIN incorrecto: los puntos se ponen rojos y se sacuden. Para que la persona reintente, cambia la `key`
   * del componente (vacía los dígitos); el aviso sigue visible mientras `error` sea true.
   */
  error?: boolean;
  deshabilitado?: boolean;
  instruccion?: string;
  /** Texto del aviso cuando `error` es true (por defecto, "PIN incorrecto…"). */
  mensajeError?: string;
  /** Texto bajo los puntos (Figma M10: qué pasa tras 5 intentos). */
  nota?: ReactNode;
};

const teclas = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "borrar"] as const;

/** Figma: puntos del PIN + "teclado" de la hoja de firma. También acepta el teclado físico. */
export function TecladoPin({ longitud = 4, onCompletar, error, deshabilitado, instruccion = "Ingresa tu PIN de firma", mensajeError = "PIN incorrecto. Inténtalo de nuevo.", nota }: Props) {
  const [pin, setPin] = useState("");
  // Fuente de verdad para pulsaciones rápidas: varias pueden llegar antes de que React vuelva a renderizar.
  const actual = useRef("");
  const bloqueado = deshabilitado || pin.length >= longitud;

  function pulsar(tecla: string) {
    if (deshabilitado) return;
    const previo = actual.current;
    if (tecla !== "borrar" && previo.length >= longitud) return;
    const nuevo = tecla === "borrar" ? previo.slice(0, -1) : previo + tecla;
    actual.current = nuevo;
    setPin(nuevo);
    if (tecla !== "borrar" && nuevo.length === longitud) onCompletar(nuevo);
  }

  useEffect(() => {
    function alTeclear(e: KeyboardEvent) {
      if (/^[0-9]$/.test(e.key)) pulsar(e.key);
      else if (e.key === "Backspace") pulsar("borrar");
    }
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  });

  return (
    <div className="flex flex-col items-center gap-[18px]">
      <p className={cn("text-subheadline", error ? "text-danger" : "text-fg-secondary")} aria-live="assertive">
        {error ? mensajeError : instruccion}
      </p>
      <div className={cn("flex gap-[18px]", error && pin.length === longitud && "animate-sacudir")} aria-hidden>
        {Array.from({ length: longitud }, (_, i) => (
          <span
            key={i}
            className={cn(
              "size-3.5 rounded-full transition-[background-color,transform] duration-150 ease-out",
              i < pin.length ? (error ? "scale-100 bg-danger" : "scale-100 bg-brand") : "border-[1.5px] border-line-strong",
            )}
          />
        ))}
      </div>
      {nota ? <p className="text-center text-footnote text-fg-secondary text-pretty">{nota}</p> : null}
      <span className="sr-only" aria-live="polite">
        {pin.length} de {longitud} dígitos
      </span>
      <div className="grid w-full grid-cols-3 gap-2" role="group" aria-label="Teclado numérico">
        {teclas.map((t, i) =>
          t === "" ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => pulsar(t)}
              disabled={deshabilitado || (t !== "borrar" && bloqueado)}
              aria-label={t === "borrar" ? "Borrar" : t}
              className={cn(
                "flex h-[50px] items-center justify-center rounded-md text-title-2 font-normal tabular-nums",
                "transition-[transform,background-color] duration-100 ease-out active:scale-[0.96] disabled:opacity-40 motion-reduce:transition-none",
                t === "borrar" ? "active:bg-sunken" : "bg-sunken active:bg-line-strong",
              )}
            >
              {t === "borrar" ? <Icono nombre="delete" tamano={24} /> : t}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
