"use client";

import { useState, useTransition } from "react";
import { Boton, CampoSeleccion, CampoSuelto, Dialogo, EtiquetaEstado, Icono, Interruptor, cn } from "@/shared/ui";
import { actualizarAreaAction, actualizarEquipoAction, crearAreaAction, crearEquipoAction } from "../api/actions";
import { TIPOS_EQUIPO, type AreaDTO, type EquipoDTO, type TipoEquipo } from "../api/tipos";
import { NOMBRE_TIPO_EQUIPO, rangoTemperatura } from "./utiles";

type Props = { areas: AreaDTO[]; equipos: EquipoDTO[] };

type Abierto =
  | { tipo: "area"; area: AreaDTO | null }
  | { tipo: "equipo"; equipo: EquipoDTO | null }
  | null;

/** W11 · Áreas y equipos: filtro por área a la izquierda y tabla de equipos con su rango de control. */
export function PanelAreas({ areas, equipos }: Props) {
  const [filtro, setFiltro] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<Abierto>(null);

  const areaFiltro = areas.find((a) => a.id === filtro) ?? null;
  const visibles = filtro ? equipos.filter((e) => e.areaId === filtro) : equipos;
  const hayAreasActivas = areas.some((a) => a.activo);

  return (
    <div className="flex flex-col gap-4 px-4 lg:px-0">
      <header className="flex flex-wrap items-end justify-between gap-3 pt-1">
        <div>
          <p className="text-subheadline-strong text-fg-secondary">Empresa</p>
          <h1 className="text-large-title">Áreas y equipos</h1>
        </div>
        <div className="flex gap-2">
          <Boton estilo="gris" tamano="mediano" onClick={() => setAbierto({ tipo: "area", area: null })}>
            Nueva área
          </Boton>
          <Boton
            tamano="mediano"
            onClick={() => setAbierto({ tipo: "equipo", equipo: null })}
            disabled={!hayAreasActivas}
            title={hayAreasActivas ? undefined : "Primero crea un área"}
          >
            Agregar equipo
          </Boton>
        </div>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <nav aria-label="Áreas" className="flex gap-1 overflow-x-auto rounded-lg bg-surface p-3 lg:flex-col">
          <BotonArea activo={filtro === null} onClick={() => setFiltro(null)} nombre="Todas" cantidad={equipos.length} />
          {areas.map((a) => (
            <BotonArea key={a.id} activo={filtro === a.id} onClick={() => setFiltro(a.id)} nombre={a.nombre} cantidad={a.cantidadEquipos} inactiva={!a.activo} />
          ))}
        </nav>

        <div className="flex min-w-0 flex-col gap-3">
          {areaFiltro ? (
            <div className="flex items-center justify-between gap-3 px-1">
              <div className="min-w-0">
                <h2 className="text-title-3">{areaFiltro.nombre}</h2>
                {areaFiltro.descripcion ? <p className="text-subheadline text-fg-secondary">{areaFiltro.descripcion}</p> : null}
              </div>
              <Boton estilo="simple" tamano="mediano" icono="pen" onClick={() => setAbierto({ tipo: "area", area: areaFiltro })}>
                Editar área
              </Boton>
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-lg bg-surface">
            <table className="w-full min-w-[620px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line text-footnote text-fg-secondary">
                  <th scope="col" className="py-3 pr-3 pl-4 font-normal">Equipo</th>
                  <th scope="col" className="px-3 py-3 font-normal">Área</th>
                  <th scope="col" className="px-3 py-3 font-normal">Rango de control</th>
                  <th scope="col" className="px-3 py-3 font-normal">Tipo</th>
                  <th scope="col" className="w-10 py-3 pr-3"><span className="sr-only">Editar</span></th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((e) => (
                  <tr
                    key={e.id}
                    onClick={() => setAbierto({ tipo: "equipo", equipo: e })}
                    className={cn("cursor-pointer border-b border-line transition-colors duration-150 last:border-b-0 hover:bg-sunken/60", !e.activo && "text-fg-tertiary")}
                  >
                    <td className="py-3 pr-3 pl-4">
                      <p className="text-headline">{e.nombre}</p>
                      {e.codigo ? <p className="text-footnote text-fg-secondary">{e.codigo}</p> : null}
                    </td>
                    <td className="px-3 py-3 text-body">{e.areaNombre}</td>
                    <td className="px-3 py-3 text-body tabular-nums">{rangoTemperatura(e.tMin, e.tMax)}</td>
                    <td className="px-3 py-3 text-body">
                      {e.activo ? NOMBRE_TIPO_EQUIPO[e.tipo] : <EtiquetaEstado tono="neutral">Inactivo</EtiquetaEstado>}
                    </td>
                    <td className="py-3 pr-3 text-right">
                      {/* La fila entera abre el editor; el botón da un destino claro para teclado y lector de pantalla. */}
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setAbierto({ tipo: "equipo", equipo: e });
                        }}
                        aria-label={`Editar ${e.nombre}`}
                        className="inline-flex size-[30px] items-center justify-center rounded-full text-fg-tertiary"
                      >
                        <Icono nombre="chevron-right" tamano={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visibles.length === 0 ? (
              <p className="px-4 py-10 text-center text-subheadline text-fg-secondary">
                {areas.length === 0
                  ? "Crea un área (Cámaras y frío, Producción…) y luego agrega sus equipos."
                  : "Esta área todavía no tiene equipos."}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <DialogoArea abierto={abierto?.tipo === "area"} area={abierto?.tipo === "area" ? abierto.area : null} onCerrar={() => setAbierto(null)} />
      <DialogoEquipo
        abierto={abierto?.tipo === "equipo"}
        equipo={abierto?.tipo === "equipo" ? abierto.equipo : null}
        areas={areas}
        areaSugerida={filtro}
        onCerrar={() => setAbierto(null)}
      />
    </div>
  );
}

function BotonArea({ activo, onClick, nombre, cantidad, inactiva }: { activo: boolean; onClick: () => void; nombre: string; cantidad: number; inactiva?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={activo || undefined}
      className={cn(
        "flex h-[38px] shrink-0 items-center justify-between gap-4 rounded-sm px-2.5 text-left text-body transition-colors duration-150",
        activo ? "bg-brand-soft font-semibold text-brand" : "hover:bg-sunken",
        inactiva && !activo && "text-fg-tertiary",
      )}
    >
      <span className="truncate">{nombre}</span>
      <span className={cn("text-footnote tabular-nums", activo ? "text-brand" : "text-fg-tertiary")}>{cantidad}</span>
    </button>
  );
}

function DialogoArea({ abierto, area, onCerrar }: { abierto: boolean; area: AreaDTO | null; onCerrar: () => void }) {
  return (
    <Dialogo abierto={abierto} onCerrar={onCerrar} titulo={area ? "Editar área" : "Nueva área"}>
      {/* `key` reinicia el formulario cada vez que se abre con otra área. */}
      {abierto ? <FormularioArea key={area?.id ?? "nueva"} area={area} onListo={onCerrar} /> : null}
    </Dialogo>
  );
}

function FormularioArea({ area, onListo }: { area: AreaDTO | null; onListo: () => void }) {
  const [nombre, setNombre] = useState(area?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(area?.descripcion ?? "");
  const [activo, setActivo] = useState(area?.activo ?? true);
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    iniciar(async () => {
      const datos = { nombre, descripcion: descripcion.trim() || undefined };
      const r = area ? await actualizarAreaAction({ areaId: area.id, ...datos, activo }) : await crearAreaAction(datos);
      if (!r.ok) return setError(r.mensaje);
      onListo();
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <CampoSuelto sobre="hundido" id="a-nombre" etiqueta="Nombre" placeholder="Ej. Cámaras y frío" required minLength={2} maxLength={100} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      <CampoSuelto sobre="hundido" id="a-desc" etiqueta="Descripción (opcional)" placeholder="Qué se hace o guarda aquí" maxLength={300} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
      {area ? <FilaInterruptor etiqueta="Área activa" ayuda="Si la desactivas, sus equipos dejan de pedir registros." activo={activo} onCambiar={setActivo} /> : null}
      <PieFormulario error={error} enviando={enviando} onCancelar={onListo} texto={area ? "Guardar" : "Crear área"} />
    </form>
  );
}

function DialogoEquipo({
  abierto,
  equipo,
  areas,
  areaSugerida,
  onCerrar,
}: {
  abierto: boolean;
  equipo: EquipoDTO | null;
  areas: AreaDTO[];
  areaSugerida: string | null;
  onCerrar: () => void;
}) {
  return (
    <Dialogo abierto={abierto} onCerrar={onCerrar} titulo={equipo ? equipo.nombre : "Agregar equipo"} subtitulo={equipo ? equipo.areaNombre : "Cámara, refrigeradora, horno… con su rango de temperatura."}>
      {abierto ? <FormularioEquipo key={equipo?.id ?? "nuevo"} equipo={equipo} areas={areas} areaSugerida={areaSugerida} onListo={onCerrar} /> : null}
    </Dialogo>
  );
}

const RANGO_SUGERIDO: Record<TipoEquipo, [number, number]> = {
  CAMARA_FRIO: [0, 5],
  REFRIGERADORA: [0, 5],
  CONGELADORA: [-25, -18],
  HORNO: [75, 250],
  VITRINA_FRIA: [0, 8],
  OTRO: [0, 25],
};

function FormularioEquipo({ equipo, areas, areaSugerida, onListo }: { equipo: EquipoDTO | null; areas: AreaDTO[]; areaSugerida: string | null; onListo: () => void }) {
  const opcionesArea = areas.filter((a) => a.activo || a.id === equipo?.areaId);
  const [nombre, setNombre] = useState(equipo?.nombre ?? "");
  const [codigo, setCodigo] = useState(equipo?.codigo ?? "");
  const [tipo, setTipo] = useState<TipoEquipo>(equipo?.tipo ?? "CAMARA_FRIO");
  const [areaId, setAreaId] = useState(equipo?.areaId ?? (opcionesArea.some((a) => a.id === areaSugerida) ? areaSugerida! : (opcionesArea[0]?.id ?? "")));
  const [tMin, setTMin] = useState(String(equipo?.tMin ?? RANGO_SUGERIDO.CAMARA_FRIO[0]));
  const [tMax, setTMax] = useState(String(equipo?.tMax ?? RANGO_SUGERIDO.CAMARA_FRIO[1]));
  const [rangoTocado, setRangoTocado] = useState(Boolean(equipo));
  const [activo, setActivo] = useState(equipo?.activo ?? true);
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const min = Number(tMin.replace(",", "."));
  const max = Number(tMax.replace(",", "."));
  const rangoInvalido = tMin.trim() !== "" && tMax.trim() !== "" && Number.isFinite(min) && Number.isFinite(max) && min >= max;

  function cambiarTipo(t: TipoEquipo) {
    setTipo(t);
    // Mientras la persona no haya escrito un rango, se sugiere el típico del tipo de equipo.
    if (!rangoTocado) {
      setTMin(String(RANGO_SUGERIDO[t][0]));
      setTMax(String(RANGO_SUGERIDO[t][1]));
    }
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!Number.isFinite(min) || !Number.isFinite(max)) return setError("Escribe el rango en números, por ejemplo 0 y 5.");
    if (rangoInvalido) return setError("La mínima debe ser menor que la máxima.");
    setError(null);
    iniciar(async () => {
      const datos = { nombre, codigo: codigo.trim() || undefined, tipo, areaId, tMin: min, tMax: max };
      const r = equipo ? await actualizarEquipoAction({ equipoId: equipo.id, ...datos, activo }) : await crearEquipoAction(datos);
      if (!r.ok) return setError(r.mensaje);
      onListo();
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <CampoSuelto sobre="hundido" id="e-nombre" etiqueta="Nombre" placeholder="Ej. Cámara 1 · Cremas y rellenos" required minLength={2} maxLength={100} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoSeleccion sobre="hundido" id="e-tipo" etiqueta="Tipo" value={tipo} onChange={(e) => cambiarTipo(e.target.value as TipoEquipo)} opciones={TIPOS_EQUIPO.map((t) => ({ valor: t, etiqueta: NOMBRE_TIPO_EQUIPO[t] }))} />
        <CampoSeleccion sobre="hundido" id="e-area" etiqueta="Área" required value={areaId} onChange={(e) => setAreaId(e.target.value)} opciones={opcionesArea.map((a) => ({ valor: a.id, etiqueta: a.nombre }))} />
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 px-1 text-subheadline-strong">Rango de control (°C)</legend>
        <div className="grid grid-cols-2 gap-4">
          <CampoSuelto
            sobre="hundido"
            id="e-min"
            etiqueta="Mínima"
            inputMode="decimal"
            required
            value={tMin}
            onChange={(e) => {
              setRangoTocado(true);
              setTMin(e.target.value);
            }}
            error={rangoInvalido ? " " : undefined}
          />
          <CampoSuelto
            sobre="hundido"
            id="e-max"
            etiqueta="Máxima"
            inputMode="decimal"
            required
            value={tMax}
            onChange={(e) => {
              setRangoTocado(true);
              setTMax(e.target.value);
            }}
            error={rangoInvalido ? " " : undefined}
          />
        </div>
        <p className={cn("px-1 text-footnote", rangoInvalido ? "text-danger" : "text-fg-secondary")}>
          {rangoInvalido ? "La mínima debe ser menor que la máxima." : "Fuera de este rango, el registro pide una acción correctiva."}
        </p>
      </fieldset>
      <CampoSuelto sobre="hundido" id="e-codigo" etiqueta="Código (opcional)" placeholder="Ej. CAM-01" maxLength={30} value={codigo} onChange={(e) => setCodigo(e.target.value)} />
      {equipo ? <FilaInterruptor etiqueta="Equipo activo" ayuda="Si lo desactivas, deja de pedir registros. Los firmados se conservan." activo={activo} onCambiar={setActivo} /> : null}
      <PieFormulario error={error} enviando={enviando} onCancelar={onListo} texto={equipo ? "Guardar" : "Agregar equipo"} />
    </form>
  );
}

function FilaInterruptor({ etiqueta, ayuda, activo, onCambiar }: { etiqueta: string; ayuda: string; activo: boolean; onCambiar: (v: boolean) => void }) {
  return (
    <div className="rounded-md bg-sunken px-4 py-1.5">
      <Interruptor etiqueta={etiqueta} checked={activo} onChange={(e) => onCambiar(e.target.checked)} />
      <p className="pb-1.5 text-footnote text-fg-secondary">{ayuda}</p>
    </div>
  );
}

function PieFormulario({ error, enviando, onCancelar, texto }: { error: string | null; enviando: boolean; onCancelar: () => void; texto: string }) {
  return (
    <>
      {error ? (
        <p role="alert" className="text-footnote text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-3">
        <Boton estilo="gris" onClick={onCancelar}>
          Cancelar
        </Boton>
        <Boton type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : texto}
        </Boton>
      </div>
    </>
  );
}
