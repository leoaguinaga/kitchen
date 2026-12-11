"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Boton, CampoCombo, CampoSuelto, ControlSegmentado, Dialogo, presentacion, type EstiloBoton, type TamanoBoton } from "@/shared/ui";
import { crearInsumoAction } from "../api/actions";
import type { UnidadInsumo } from "../api/tipos";
import { aBase } from "./formato";

const UNIDADES: readonly { valor: UnidadInsumo; etiqueta: string }[] = [
  { valor: "g", etiqueta: "Peso (kg)" },
  { valor: "ml", etiqueta: "Volumen (L)" },
  { valor: "u", etiqueta: "Unidades" },
];

/**
 * Alta de insumo (dueño y supervisor). La unidad base no se puede cambiar después: define cómo se guardan
 * stock, lotes y recetas (g, ml o u). El stock mínimo se escribe en kg/L/u y se guarda en la unidad base.
 */
export function NuevoInsumo({
  categorias,
  estilo = "tintado",
  tamano = "mediano",
  className,
}: {
  categorias: string[];
  estilo?: EstiloBoton;
  tamano?: TamanoBoton;
  className?: string;
}) {
  const id = useId();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState("");
  const [unidad, setUnidad] = useState<UnidadInsumo>("g");
  const [minimo, setMinimo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const stockMinimo = minimo.trim() ? aBase(minimo, unidad) : 0;
  const minimoInvalido = stockMinimo === null;
  const listo = nombre.trim().length >= 2 && !minimoInvalido;

  function cerrar() {
    setAbierto(false);
    setError(null);
  }

  function enviar() {
    if (!listo || stockMinimo === null) return;
    setError(null);
    iniciar(async () => {
      const r = await crearInsumoAction({
        nombre: nombre.trim(),
        categoria: categoria.trim() || undefined,
        unidad,
        stockMinimo,
      });
      if (!r.ok) return setError(r.mensaje);
      setAbierto(false);
      setNombre("");
      setCategoria("");
      setMinimo("");
      setUnidad("g");
      setAviso(`${r.data.nombre} agregado al almacén.`);
      router.refresh();
    });
  }

  return (
    <>
      <Boton tamano={tamano} estilo={estilo} className={className} onClick={() => setAbierto(true)}>
        Nuevo insumo
      </Boton>
      {aviso ? (
        <p role="status" className="sr-only">
          {aviso}
        </p>
      ) : null}
      <Dialogo
        abierto={abierto}
        onCerrar={cerrar}
        titulo="Nuevo insumo"
        subtitulo="Luego registra su primer ingreso para tener stock."
        pie={
          <>
            <Boton estilo="gris" onClick={cerrar}>
              Cancelar
            </Boton>
            <Boton disabled={!listo || enviando} onClick={enviar}>
              {enviando ? "Guardando…" : "Crear insumo"}
            </Boton>
          </>
        }
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            enviar();
          }}
        >
          <CampoSuelto
            sobre="hundido"
            etiqueta="Nombre"
            id={`${id}-n`}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Harina pastelera"
            autoComplete="off"
            maxLength={120}
          />
          <CampoCombo
            sobre="hundido"
            etiqueta="Categoría"
            id={`${id}-c`}
            opciones={categorias}
            valor={categoria}
            onCambiar={setCategoria}
            placeholder="Buscar o crear · opcional"
            textoNuevo="Crear categoría"
            maxLength={80}
          />
          <div className="flex flex-col gap-1.5">
            <ControlSegmentado etiqueta="Se mide en" opciones={UNIDADES} valor={unidad} onCambiar={setUnidad} />
            <p className="px-1 text-footnote text-fg-secondary">No se puede cambiar después: define cómo se guardan el stock, los lotes y las recetas.</p>
          </div>
          <CampoSuelto
            sobre="hundido"
            etiqueta="Stock mínimo"
            id={`${id}-m`}
            inputMode="decimal"
            value={minimo}
            onChange={(e) => setMinimo(e.target.value)}
            placeholder="0"
            error={minimoInvalido ? "Escribe un número válido." : undefined}
            ayuda={minimoInvalido ? undefined : "Bajo este stock aparece como «Stock bajo»."}
            accesorio={<span className="text-body text-fg-secondary">{presentacion(unidad)}</span>}
          />
          {error ? (
            <p role="alert" className="text-footnote text-danger">
              {error}
            </p>
          ) : null}
          <button type="submit" hidden aria-hidden tabIndex={-1} />
        </form>
      </Dialogo>
    </>
  );
}
