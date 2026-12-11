"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Aviso, BarraInferior, Boton, CampoSeleccion, Hoja, Icono, Medicion, TecladoPin } from "@/shared/ui";
import { corregirRegistroAction } from "../api/actions";
import type { CampoPlantillaDTO, RegistroDetalleDTO } from "../api/tipos";
import { aNumero, numeroFuera, rangoDe, textoRango, verificacionFuera, type EquipoRango } from "./evaluar";

type Dato = { ruta: string[]; campo: CampoPlantillaDTO; equipo: EquipoRango | null; etiqueta: string; original: unknown };

const leer = (obj: Record<string, unknown>, ruta: string[]): unknown => ruta.reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);

function escribir(obj: Record<string, unknown>, ruta: string[], v: unknown): Record<string, unknown> {
  const [k, ...resto] = ruta;
  if (resto.length === 0) return { ...obj, [k]: v };
  return { ...obj, [k]: escribir((obj[k] as Record<string, unknown>) ?? {}, resto, v) };
}

const mostrar = (c: CampoPlantillaDTO, v: unknown) =>
  v === undefined || v === null || v === "" ? "vacío" : c.tipo === "verificacion" ? (v === "si" ? "Sí" : "No") : c.tipo === "numero" ? `${String(v).replace(".", ",")}${c.unidad ? ` ${c.unidad}` : ""}` : String(v);

/** Lista de datos que se pueden corregir (los checklists por persona no: se vuelven a firmar en una nueva revisión). */
function datosDe(r: RegistroDetalleDTO, equipos: readonly EquipoRango[]): Dato[] {
  const datos: Dato[] = [];
  const por = r.valores.porEquipo as Record<string, Record<string, unknown>> | undefined;
  const propios = r.campos.filter((c) => c.tipo === "numero" || c.tipo === "verificacion");
  if (por) {
    for (const [id, vals] of Object.entries(por)) {
      const eq = equipos.find((e) => e.id === id) ?? null;
      for (const c of propios) datos.push({ ruta: ["porEquipo", id, c.clave], campo: c, equipo: eq, etiqueta: `${eq?.nombre ?? "Equipo"}${c.tipo === "numero" && c.clave === "temperatura_c" ? "" : ` · ${c.etiqueta}`}`, original: vals[c.clave] });
    }
  }
  const unico = r.equipoNombre ? (equipos.find((e) => e.nombre === r.equipoNombre) ?? null) : null;
  for (const c of r.campos) {
    if ((por && propios.includes(c)) || c.tipo === "persona_checklist" || c.tipo === "foto" || c.tipo === "equipos_temperatura") continue;
    datos.push({ ruta: [c.clave], campo: c, equipo: unico, etiqueta: c.clave === "temperatura_c" && r.equipoNombre ? r.equipoNombre : c.etiqueta, original: r.valores[c.clave] });
  }
  return datos;
}

/** M16 · Corregir un registro firmado: se elige el dato, el valor nuevo y el motivo; se firma como versión N+1. */
export function CorregirRegistro({ registro: r, equipos, firmante }: { registro: RegistroDetalleDTO; equipos: readonly EquipoRango[]; firmante: string }) {
  const router = useRouter();
  const idMotivo = useId();
  const datos = datosDe(r, equipos);
  const [elegido, setElegido] = useState(0);
  const [valores, setValores] = useState<Record<string, unknown>>(r.valores);
  const [motivo, setMotivo] = useState("");
  const [accion, setAccion] = useState(r.accionCorrectiva?.descripcion ?? "");
  const [firmando, setFirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [enviando, setEnviando] = useState(false);

  const dato = datos[elegido];
  const actual = dato ? leer(valores, dato.ruta) : undefined;
  const cambios = datos.filter((d) => JSON.stringify(leer(valores, d.ruta)) !== JSON.stringify(d.original));
  const fuera = datos.some((d) => {
    const v = leer(valores, d.ruta);
    return d.campo.tipo === "numero" ? numeroFuera(aNumero(v), rangoDe(d.campo, d.equipo)) : d.campo.tipo === "verificacion" && verificacionFuera(d.campo, v);
  });
  const faltaAccion = fuera && accion.trim().length < 5;
  const listo = cambios.length > 0 && motivo.trim().length >= 10 && !faltaAccion;
  const razon = cambios.length === 0 ? "Cambia al menos un dato" : motivo.trim().length < 10 ? "Escribe el motivo (mínimo 10 letras)" : faltaAccion ? "Sigue fuera de rango: escribe la acción correctiva" : null;

  const poner = (v: unknown) => dato && setValores((p) => escribir(p, dato.ruta, v));

  async function firmar(pin: string) {
    setEnviando(true);
    try {
      // Los números editados llegan como texto ("4,8"): se envían como número.
      let final = valores;
      for (const d of datos) if (d.campo.tipo === "numero" && typeof leer(final, d.ruta) === "string") final = escribir(final, d.ruta, aNumero(leer(final, d.ruta)));
      const res = await corregirRegistroAction({
        registroOriginalId: r.id,
        motivo: motivo.trim(),
        valores: final,
        // Las fotos del registro siguen siendo la evidencia de la nueva versión.
        evidenciasIds: r.evidencias.filter((e) => e.tipo === "REGISTRO").map((e) => e.id),
        accionCorrectiva: fuera ? { descripcion: accion.trim(), evidenciasIds: [] } : undefined,
        pin,
        dispositivo: navigator.userAgent.slice(0, 200),
      });
      if (res.ok) {
        router.replace(`/registros/${res.data.registroId}`);
        router.refresh();
        return;
      }
      setError(res.mensaje);
    } catch {
      setError("No hay señal. Inténtalo cuando vuelva la conexión.");
    }
    setIntento((n) => n + 1);
    setEnviando(false);
  }

  if (!dato) {
    return <Aviso tono="info" titulo="Este registro no tiene datos que se puedan corregir aquí" className="mx-4 lg:mx-0" />;
  }

  const rango = rangoDe(dato.campo, dato.equipo);
  const n = aNumero(actual);
  const fueraDato = dato.campo.tipo === "numero" && numeroFuera(n, rango);
  const tr = textoRango(rango, dato.campo.unidad);

  return (
    <>
      <div className="flex flex-col gap-5 px-4 pb-44 lg:max-w-xl lg:px-0">
        <Aviso tono="info" icono="copy" titulo={`Se creará la versión ${r.version + 1}`}>
          La versión {r.version} queda guardada y aparece en el expediente con tu motivo.
        </Aviso>

        <CampoSeleccion
          etiqueta="Dato a corregir"
          id="dato"
          value={String(elegido)}
          onChange={(e) => setElegido(Number(e.target.value))}
          opciones={datos.map((d, i) => ({ valor: String(i), etiqueta: d.etiqueta }))}
        />

        {dato.campo.tipo === "numero" ? (
          <Medicion
            idCampo="valor"
            etiqueta={dato.etiqueta}
            unidad={dato.campo.unidad}
            fueraDeRango={fueraDato}
            ayuda={`Antes: ${mostrar(dato.campo, dato.original)}${tr ? ` · ${fueraDato ? "Fuera" : "Dentro"} del rango ${tr}` : ""}`}
            valor={
              <span className="relative inline-block min-w-[1ch]">
                <span aria-hidden className="invisible whitespace-pre">{(typeof actual === "number" ? String(actual).replace(".", ",") : typeof actual === "string" ? actual : "") || "—"}</span>
                <input
                  id="valor"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="—"
                  value={typeof actual === "number" ? String(actual).replace(".", ",") : typeof actual === "string" ? actual : ""}
                  onChange={(e) => poner(e.target.value.replace(/[^0-9,.\-−]/g, ""))}
                  className="absolute inset-0 w-full bg-transparent tabular-nums outline-none"
                />
              </span>
            }
          />
        ) : dato.campo.tipo === "verificacion" ? (
          <fieldset className="flex flex-col gap-2 rounded-lg bg-surface p-4">
            <legend className="sr-only">{dato.etiqueta}</legend>
            <p className="text-body">{dato.etiqueta}</p>
            <div className="flex rounded-sm bg-sunken p-0.5">
              {(["si", "no"] as const).map((v) => (
                <label key={v} className={`flex h-9 flex-1 cursor-pointer items-center justify-center rounded-[7px] text-subheadline ${actual === v ? (v === "si" ? "bg-ok text-on-brand" : "bg-danger text-on-brand") : ""}`}>
                  <input type="radio" name="verif" value={v} checked={actual === v} onChange={() => poner(v)} className="sr-only" />
                  {v === "si" ? "Sí" : "No"}
                </label>
              ))}
            </div>
            <p className="text-footnote text-fg-secondary">Antes: {mostrar(dato.campo, dato.original)}</p>
          </fieldset>
        ) : dato.campo.tipo === "opcion" ? (
          <CampoSeleccion etiqueta={dato.etiqueta} id="valor" value={typeof actual === "string" ? actual : ""} onChange={(e) => poner(e.target.value)} opciones={[{ valor: "", etiqueta: "Elegir" }, ...(dato.campo.opciones ?? []).map((o) => ({ valor: o, etiqueta: o }))]} />
        ) : (
          <label className="flex flex-col gap-1.5">
            <span className="px-1 text-subheadline-strong">{dato.etiqueta}</span>
            {dato.campo.tipo === "fecha" ? (
              <input type="date" value={typeof actual === "string" ? actual : ""} onChange={(e) => poner(e.target.value)} className="h-[50px] rounded-md bg-surface px-4 text-body outline-none" />
            ) : (
              <textarea value={typeof actual === "string" ? actual : ""} onChange={(e) => poner(e.target.value)} rows={3} className="resize-none rounded-md bg-surface p-4 text-body outline-none" />
            )}
          </label>
        )}

        {cambios.length > 0 ? (
          <p className="flex items-start gap-2 px-1 text-footnote text-fg-secondary">
            <Icono nombre="pencil" tamano={14} className="mt-0.5 shrink-0" />
            {cambios.length === 1 ? "1 dato cambiado: " : `${cambios.length} datos cambiados: `}
            {cambios.map((d) => d.etiqueta).join(", ")}
          </p>
        ) : null}

        {fuera ? (
          <label className="flex flex-col gap-1.5">
            <span className="px-1 text-subheadline-strong">Acción correctiva (sigue fuera de rango)</span>
            <textarea value={accion} onChange={(e) => setAccion(e.target.value)} rows={3} className="resize-none rounded-md bg-surface p-4 text-body outline-none" />
          </label>
        ) : null}

        <label htmlFor={idMotivo} className="flex flex-col gap-1.5">
          <span className="px-1 text-subheadline-strong">Motivo de la corrección (obligatorio)</span>
          <textarea
            id={idMotivo}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            rows={3}
            placeholder="Ej. Anoté mal: el termómetro marcaba 4,8 °C. Lo confirmé con la foto de las 13:05."
            className="resize-none rounded-md border-[1.5px] border-line-strong bg-surface p-4 text-body outline-none placeholder:text-fg-tertiary focus:border-brand"
          />
        </label>
      </div>

      <BarraInferior className="lg:static lg:mt-2 lg:max-w-xl lg:border-0 lg:bg-transparent lg:backdrop-filter-none [&>div]:lg:px-0">
        <p className="flex items-center justify-center gap-1.5 text-footnote text-fg-secondary">
          {razon ?? (
            <>
              <Icono nombre="pen" tamano={14} />
              Firmarás como {firmante}
            </>
          )}
        </p>
        <Boton completo estilo={listo ? "relleno" : "gris"} disabled={!listo} onClick={() => setFirmando(true)}>
          Firmar corrección
        </Boton>
      </BarraInferior>

      <Hoja
        abierta={firmando}
        onCerrar={() => {
          setFirmando(false);
          setError(null);
        }}
        titulo="Firmar corrección"
      >
        <p className="rounded-lg bg-sunken p-4 text-subheadline">
          {r.titulo} · versión {r.version + 1}
          <br />
          <span className="text-fg-secondary">«{motivo.trim()}»</span>
        </p>
        <TecladoPin key={intento} error={Boolean(error)} mensajeError={error ?? undefined} deshabilitado={enviando} onCompletar={firmar} />
        <p className="flex gap-2 text-footnote text-fg-secondary">
          <Icono nombre="lock" tamano={14} className="mt-0.5 shrink-0" />
          La versión {r.version} no se borra: queda en el historial y en el expediente junto con esta corrección.
        </p>
      </Hoja>
    </>
  );
}
