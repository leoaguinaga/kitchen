"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "./cn";
import { Hoja } from "./hoja";
import { Icono } from "./icono";

const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();

type Fila = { tipo: "opcion" | "nuevo"; texto: string };

/** Filtra sin tildes ni mayúsculas y, si se permite, agrega «Crear …» al final cuando no hay coincidencia exacta. */
function filtrar(opciones: readonly string[], consulta: string, permitirNuevo: boolean) {
  const q = normalizar(consulta);
  const exacta = opciones.find((o) => normalizar(o) === q);
  const filtradas = q && !exacta ? opciones.filter((o) => normalizar(o).includes(q)) : [...opciones];
  const filas: Fila[] = filtradas.map((texto) => ({ tipo: "opcion", texto }));
  if (permitirNuevo && q && !exacta) filas.push({ tipo: "nuevo", texto: consulta.trim() });
  return { exacta, filas };
}

type Props = {
  etiqueta: string;
  id: string;
  /** Opciones existentes (categorías, proveedores, motivos frecuentes…). */
  opciones: readonly string[];
  valor: string;
  onCambiar: (valor: string) => void;
  placeholder?: string;
  /**
   * `true`: ofrece «Crear …» con lo escrito (categoría o proveedor nuevo).
   * `false`: las opciones son sugerencias; en `campo` lo escrito igual se guarda tal cual (motivo libre).
   */
  permitirNuevo?: boolean;
  /** Prefijo de la fila de crear: «Crear categoría «X»». */
  textoNuevo?: string;
  /**
   * `campo`: caja con etiqueta encima y lista desplegable (web y diálogos).
   * `celda`: fila de una `Lista` de celular (etiqueta a la izquierda, valor a la derecha) que abre una hoja con buscador.
   */
  variante?: "campo" | "celda";
  sobre?: "fondo" | "hundido";
  ayuda?: string;
  maxLength?: number;
};

/**
 * Estándar para elegir de una lista con buscador (reemplaza a `<datalist>`). Combobox ARIA 1.2: flechas, Enter y Esc.
 * Si lo escrito coincide con una opción salvo mayúsculas o tildes, se usa la existente para no duplicar.
 */
export function CampoCombo(props: Props) {
  return props.variante === "celda" ? <ComboCelda {...props} /> : <ComboCampo {...props} />;
}

/** Lista de resultados compartida por las dos variantes. */
function ListaOpciones({ id, etiqueta, filas, indice, valor, textoNuevo, onActivar, onElegir, flotante, hidden }: { id: string; etiqueta: string; filas: Fila[]; indice: number; valor: string; textoNuevo: string; onActivar: (i: number) => void; onElegir: (t: string) => void; flotante: boolean; hidden?: boolean }) {
  return (
    <ul
      id={id}
      role="listbox"
      aria-label={etiqueta}
      hidden={hidden}
      className={cn(
        "overflow-y-auto",
        flotante ? "absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-60 rounded-md bg-surface p-1 shadow-[0_8px_30px_rgb(0_0_0/0.16),0_0_0_1px_var(--color-line)]" : "-mx-1 max-h-[50dvh] p-1",
      )}
    >
      {filas.map((f, i) => {
        const elegido = f.tipo === "opcion" && f.texto === valor;
        return (
          <li
            key={`${f.tipo}-${f.texto}`}
            id={`${id}-${i}`}
            role="option"
            aria-selected={elegido}
            onMouseDown={(e) => e.preventDefault()}
            onMouseMove={() => onActivar(i)}
            onClick={() => onElegir(f.texto)}
            className={cn("flex cursor-pointer items-center gap-2 rounded-sm px-3 text-body", flotante ? "h-10" : "h-12", i === indice ? "bg-sunken" : "", f.tipo === "nuevo" ? "text-brand" : "")}
          >
            {f.tipo === "nuevo" ? (
              <>
                <Icono nombre="plus" tamano={16} className="shrink-0" />
                <span className="min-w-0 truncate">
                  {textoNuevo} «{f.texto}»
                </span>
              </>
            ) : (
              <>
                <span className="min-w-0 flex-1 truncate">{f.texto}</span>
                {elegido ? <Icono nombre="check" tamano={16} className="shrink-0 text-brand" /> : null}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Flechas, Enter y Esc sobre la lista; devuelve true si consumió la tecla. */
function manejarTeclas(e: React.KeyboardEvent, { abierto, filas, indice, abrir, cerrar, activar, elegir }: { abierto: boolean; filas: Fila[]; indice: number; abrir: () => void; cerrar: () => void; activar: (i: number) => void; elegir: (t: string) => void }) {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    if (!abierto) return abrir();
    const n = Math.max(filas.length, 1);
    activar((indice + (e.key === "ArrowDown" ? 1 : -1) + n) % n);
  } else if (e.key === "Enter" && abierto && filas.length > 0) {
    e.preventDefault();
    elegir(filas[indice].texto);
  } else if (e.key === "Escape" && abierto) {
    // Que Esc cierre la lista antes que el diálogo.
    e.preventDefault();
    e.stopPropagation();
    cerrar();
  }
}

function ComboCampo({ etiqueta, id, opciones, valor, onCambiar, placeholder, permitirNuevo = true, textoNuevo = "Crear", sobre = "fondo", ayuda, maxLength }: Props) {
  const idLista = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);

  const { exacta, filas } = filtrar(opciones, valor, permitirNuevo);
  const indice = Math.min(activo, Math.max(filas.length - 1, 0));
  const mostrar = abierto && filas.length > 0;

  function elegir(texto: string) {
    onCambiar(texto);
    setAbierto(false);
  }

  function alSalir() {
    setAbierto(false);
    if (exacta && exacta !== valor) onCambiar(exacta);
    else if (valor !== valor.trim()) onCambiar(valor.trim());
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="px-1 text-subheadline-strong">
        {etiqueta}
      </label>
      <div className="relative">
        <div
          className={cn(
            "flex h-[50px] items-center gap-2 rounded-md border border-transparent pr-2 pl-4 transition-colors duration-150 focus-within:border-brand",
            sobre === "hundido" ? "bg-sunken" : "bg-surface",
          )}
        >
          <Icono nombre="search" tamano={16} className="shrink-0 text-fg-tertiary" />
          <input
            ref={ref}
            id={id}
            role="combobox"
            aria-expanded={mostrar}
            aria-controls={idLista}
            aria-autocomplete="list"
            aria-activedescendant={mostrar ? `${idLista}-${indice}` : undefined}
            aria-describedby={ayuda ? `${id}-ayuda` : undefined}
            autoComplete="off"
            maxLength={maxLength}
            value={valor}
            placeholder={placeholder}
            onChange={(e) => {
              onCambiar(e.target.value);
              setActivo(0);
              setAbierto(true);
            }}
            onFocus={() => setAbierto(true)}
            onClick={() => setAbierto(true)}
            onBlur={alSalir}
            onKeyDown={(e) => manejarTeclas(e, { abierto: mostrar, filas, indice, abrir: () => setAbierto(true), cerrar: () => setAbierto(false), activar: setActivo, elegir })}
            className="h-full min-w-0 flex-1 bg-transparent text-body text-fg outline-none placeholder:text-fg-tertiary"
          />
          {valor ? (
            <button
              type="button"
              aria-label={`Quitar ${etiqueta.toLowerCase()}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onCambiar("");
                setActivo(0);
                setAbierto(true);
                ref.current?.focus();
              }}
              className="flex size-8 items-center justify-center rounded-full text-fg-tertiary transition-colors hover:bg-line/60 hover:text-fg-secondary"
            >
              <Icono nombre="x" tamano={16} />
            </button>
          ) : (
            <Flecha className="mr-2" />
          )}
        </div>
        <ListaOpciones id={idLista} etiqueta={etiqueta} filas={filas} indice={indice} valor={valor} textoNuevo={textoNuevo} onActivar={setActivo} onElegir={elegir} flotante hidden={!mostrar} />
      </div>
      {ayuda ? (
        <p id={`${id}-ayuda`} className="px-1 text-footnote text-fg-secondary">
          {ayuda}
        </p>
      ) : null}
    </div>
  );
}

function ComboCelda({ etiqueta, id, opciones, valor, onCambiar, placeholder = "Elegir", permitirNuevo = true, textoNuevo = "Crear", maxLength }: Props) {
  const idLista = useId();
  const refBusqueda = useRef<HTMLInputElement>(null);
  const [abierta, setAbierta] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [activo, setActivo] = useState(0);

  const { exacta, filas } = filtrar(opciones, busqueda, permitirNuevo);
  const indice = Math.min(activo, Math.max(filas.length - 1, 0));

  // Con mouse o teclado, el foco va al buscador. En pantallas táctiles no, para que el teclado no tape la lista.
  useEffect(() => {
    if (!abierta || !window.matchMedia("(pointer: fine)").matches) return;
    const t = requestAnimationFrame(() => refBusqueda.current?.focus());
    return () => cancelAnimationFrame(t);
  }, [abierta]);

  function abrir() {
    setBusqueda("");
    setActivo(0);
    setAbierta(true);
  }

  function elegir(texto: string) {
    onCambiar(exacta && normalizar(texto) === normalizar(exacta) ? exacta : texto);
    setAbierta(false);
  }

  return (
    <>
      <button
        type="button"
        id={id}
        onClick={abrir}
        aria-haspopup="dialog"
        className="relative flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left outline-offset-[-2px] not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-line active:bg-sunken"
      >
        <span className="shrink-0 text-body">{etiqueta}</span>
        <span className={cn("min-w-0 flex-1 truncate text-right text-body", valor ? "text-fg-secondary" : "text-fg-tertiary")}>{valor || placeholder}</span>
        <Icono nombre="chevron-right" tamano={16} className="shrink-0 text-fg-tertiary" />
      </button>
      <Hoja abierta={abierta} onCerrar={() => setAbierta(false)} titulo={etiqueta}>
        <div className="flex h-11 items-center gap-2 rounded-md bg-sunken px-3 focus-within:outline-2 focus-within:outline-brand">
          <Icono nombre="search" tamano={16} className="shrink-0 text-fg-tertiary" />
          <input
            ref={refBusqueda}
            role="combobox"
            aria-label={`Buscar ${etiqueta.toLowerCase()}`}
            aria-expanded
            aria-controls={idLista}
            aria-autocomplete="list"
            aria-activedescendant={filas.length ? `${idLista}-${indice}` : undefined}
            autoComplete="off"
            enterKeyHint="done"
            maxLength={maxLength}
            value={busqueda}
            placeholder="Buscar"
            onChange={(e) => {
              setBusqueda(e.target.value);
              setActivo(0);
            }}
            onKeyDown={(e) => manejarTeclas(e, { abierto: true, filas, indice, abrir: () => {}, cerrar: () => setAbierta(false), activar: setActivo, elegir })}
            className="h-full min-w-0 flex-1 bg-transparent text-body text-fg outline-none placeholder:text-fg-tertiary"
          />
        </div>
        {filas.length ? (
          <ListaOpciones id={idLista} etiqueta={etiqueta} filas={filas} indice={indice} valor={valor} textoNuevo={textoNuevo} onActivar={setActivo} onElegir={elegir} flotante={false} />
        ) : (
          <p className="py-6 text-center text-subheadline text-fg-secondary">{busqueda ? "Sin resultados." : permitirNuevo ? "Todavía no hay opciones. Escribe para crear una." : "No hay opciones."}</p>
        )}
      </Hoja>
    </>
  );
}

function Flecha({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={cn("pointer-events-none size-4 text-fg-tertiary", className)} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="m4 6 4 4 4-4" />
    </svg>
  );
}
