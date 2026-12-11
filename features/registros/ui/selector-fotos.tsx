"use client";

/* eslint-disable @next/next/no-img-element -- vistas previas locales (blob:), no pasan por el optimizador de imágenes. */

import { useEffect, useId, useRef } from "react";
import { Icono, cn, useEnLinea } from "@/shared/ui";
import { comprimirImagen, subirEvidencia, type TipoEvidencia } from "./fotos";

export type Foto = {
  clave: string;
  /** Vista previa local (blob:). */
  url: string;
  blob: Blob;
  tomadaEn: Date;
  /** "espera": tomada sin señal; sube sola cuando vuelve la conexión. */
  estado: "subiendo" | "lista" | "error" | "espera";
  avance: number;
  evidenciaId?: string;
  error?: string;
};

type Props = {
  tipo: TipoEvidencia;
  fotos: Foto[];
  /** Recibe una función de actualización: varias subidas terminan a la vez y cada una cambia solo su foto. */
  onCambio: (actualizar: (fotos: Foto[]) => Foto[]) => void;
  maximo?: number;
  /** Texto bajo las fotos ("Toma la foto del termómetro…"). */
  ayuda?: string;
  deshabilitado?: boolean;
};

const formatoHora = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Lima" });

/**
 * Figma M12: miniaturas con la hora y el botón "+ Foto". En el celular abre la cámara trasera directo
 * (`capture="environment"`); en la computadora, el selector de archivos.
 * Cada foto se comprime y sube apenas se toma, así al firmar ya está lista.
 */
export function SelectorFotos({ tipo, fotos, onCambio, maximo = 4, ayuda, deshabilitado }: Props) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const enLinea = useEnLinea();

  // Libera las vistas previas al salir de la pantalla.
  const urls = useRef<string[]>([]);
  useEffect(() => {
    urls.current = fotos.map((f) => f.url);
  }, [fotos]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const cambiarFoto = (clave: string, cambios: Partial<Foto>) => onCambio((lista) => lista.map((f) => (f.clave === clave ? { ...f, ...cambios } : f)));

  async function subir(foto: Foto) {
    cambiarFoto(foto.clave, { estado: "subiendo", avance: 0, error: undefined });
    try {
      const evidencia = await subirEvidencia({
        blob: foto.blob,
        tipo,
        tomadaEn: foto.tomadaEn,
        onAvance: (avance) => cambiarFoto(foto.clave, { avance }),
      });
      cambiarFoto(foto.clave, {
        estado: "lista",
        avance: 100,
        evidenciaId: evidencia.id,
        tomadaEn: new Date(evidencia.tomadaEn),
      });
    } catch (e) {
      if (!navigator.onLine) cambiarFoto(foto.clave, { estado: "espera", avance: 0 });
      else cambiarFoto(foto.clave, { estado: "error", error: e instanceof Error ? e.message : "No se pudo subir" });
    }
  }

  // Al volver la señal, sube las fotos que esperaban.
  useEffect(() => {
    if (!enLinea || deshabilitado) return;
    for (const f of fotos) if (f.estado === "espera") void subir(f);
  });

  async function elegir(archivos: FileList | null) {
    if (!archivos?.length) return;
    const libres = maximo - fotos.length;
    for (const archivo of Array.from(archivos).slice(0, libres)) {
      let blob: Blob;
      try {
        blob = await comprimirImagen(archivo);
      } catch {
        continue; // No es una imagen legible (p. ej. HEIC en un navegador que no lo abre): se ignora.
      }
      // Se marca con la hora actual y al confirmar la subida se reemplaza por la hora oficial del servidor.
      const tomadaEn = new Date();
      const foto: Foto = { clave: crypto.randomUUID(), url: URL.createObjectURL(blob), blob, tomadaEn, estado: navigator.onLine ? "subiendo" : "espera", avance: 0 };
      onCambio((lista) => [...lista, foto]);
      if (navigator.onLine) void subir(foto);
    }
    if (entrada.current) entrada.current.value = "";
  }

  function quitar(foto: Foto) {
    URL.revokeObjectURL(foto.url);
    onCambio((lista) => lista.filter((f) => f.clave !== foto.clave));
  }

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-wrap gap-2" aria-label="Fotos">
        {fotos.map((f) => (
          <li key={f.clave} className="relative">
            <div className={cn("relative size-[72px] overflow-hidden rounded-md bg-sunken", f.estado === "error" && "outline-2 -outline-offset-2 outline-danger")}>
              <img src={f.url} alt={`Foto de las ${formatoHora.format(f.tomadaEn)}`} className={cn("size-full object-cover transition-opacity duration-200", f.estado !== "lista" && "opacity-50")} />
              {f.estado === "subiendo" ? (
                <span className="absolute inset-x-1.5 bottom-1.5 h-1 overflow-hidden rounded-full bg-white/60" role="progressbar" aria-valuenow={f.avance} aria-valuemin={0} aria-valuemax={100} aria-label="Subiendo foto">
                  <span className="block h-full rounded-full bg-brand transition-[width] duration-200 ease-out" style={{ width: `${Math.max(f.avance, 8)}%` }} />
                </span>
              ) : f.estado === "error" ? (
                <button type="button" onClick={() => subir(f)} className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-danger-soft/80 text-caption text-danger">
                  <Icono nombre="alert" tamano={18} />
                  Reintentar
                </button>
              ) : f.estado === "espera" ? (
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/55 py-0.5 text-caption text-white">
                  <Icono nombre="clock" tamano={12} />
                  En espera
                </span>
              ) : (
                <span className="absolute inset-x-0 bottom-0 bg-black/45 py-0.5 text-center text-caption text-white tabular-nums">{formatoHora.format(f.tomadaEn)}</span>
              )}
            </div>
            {!deshabilitado ? (
              <button
                type="button"
                onClick={() => quitar(f)}
                aria-label="Quitar foto"
                className="absolute -top-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full bg-fg text-canvas shadow-sm"
              >
                <Icono nombre="x" tamano={14} />
              </button>
            ) : null}
          </li>
        ))}
        {fotos.length < maximo && !deshabilitado ? (
          <li>
            <label
              htmlFor={id}
              className="flex size-[72px] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-line-strong text-brand transition-[transform,background-color] duration-150 ease-out active:scale-[0.96] active:bg-sunken has-focus-visible:outline-2 has-focus-visible:outline-brand"
            >
              <Icono nombre={fotos.length === 0 ? "camera" : "plus"} tamano={22} />
              <span className="text-caption">Foto</span>
              <input
                ref={entrada}
                id={id}
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="sr-only"
                onChange={(e) => void elegir(e.target.files)}
              />
            </label>
          </li>
        ) : null}
      </ul>
      {fotos.some((f) => f.estado === "error") ? (
        <p role="alert" className="text-footnote text-danger">
          Una foto no se subió ({fotos.find((f) => f.estado === "error")?.error}). Toca «Reintentar».
        </p>
      ) : fotos.some((f) => f.estado === "espera") ? (
        <p className="text-footnote text-fg-secondary">Las fotos se suben solas cuando vuelva la señal.</p>
      ) : ayuda ? (
        <p className="text-footnote text-fg-secondary">{ayuda}</p>
      ) : null}
    </div>
  );
}
