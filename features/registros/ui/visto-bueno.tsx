"use client";

/* eslint-disable @next/next/no-img-element -- fotos firmadas desde R2 con URL temporal. */

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Boton, Hoja, Icono, TecladoPin } from "@/shared/ui";
import { darVistoBuenoAction } from "../api/actions";
import type { AccionCorrectivaDTO } from "../api/tipos";

type Paso = "revisar" | "comentar" | "pin";

/**
 * M17 · Visto bueno de una acción correctiva. El supervisor o el dueño revisa qué se hizo y aprueba o pide otra
 * acción (con comentario). Las dos opciones se firman con su PIN.
 */
export function BotonVistoBueno({
  registroId,
  accion,
  resumen,
  firmante,
  className,
  estilo = "relleno",
}: {
  registroId: string;
  accion: AccionCorrectivaDTO;
  /** Qué salió fuera de rango, en una línea ("Cámara 2 · 7,8 °C"). */
  resumen: { texto: string; valor: string | null }[];
  firmante: string;
  className?: string;
  estilo?: "relleno" | "tintado";
}) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(false);
  const [paso, setPaso] = useState<Paso>("revisar");
  const [decision, setDecision] = useState<"APROBADO" | "OBSERVADO">("APROBADO");
  const [comentario, setComentario] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [enviando, setEnviando] = useState(false);

  function cerrar() {
    setAbierta(false);
    setPaso("revisar");
    setError(null);
  }

  async function firmar(pin: string) {
    setEnviando(true);
    try {
      const r = await darVistoBuenoAction({ registroId, decision, comentario: decision === "OBSERVADO" ? comentario.trim() : undefined, pin, dispositivo: navigator.userAgent.slice(0, 200) });
      if (r.ok) {
        cerrar();
        router.refresh();
      } else {
        setError(r.mensaje);
        setIntento((n) => n + 1);
      }
    } catch {
      setError("No hay señal. Inténtalo cuando vuelva la conexión.");
      setIntento((n) => n + 1);
    }
    setEnviando(false);
  }

  return (
    <>
      <Boton estilo={estilo} className={className} completo={!className} onClick={() => setAbierta(true)}>
        Revisar acción correctiva
      </Boton>
      <Hoja abierta={abierta} onCerrar={cerrar} titulo="Acción correctiva">
        <dl className="flex flex-col gap-2 rounded-lg bg-sunken p-4 text-subheadline">
          {resumen.map((m) => (
            <div key={m.texto} className="flex items-baseline justify-between gap-3">
              <dt className="min-w-0 text-fg-secondary">{m.texto}</dt>
              {m.valor ? <dd className="shrink-0 font-semibold text-danger tabular-nums">{m.valor}</dd> : null}
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-fg-secondary">Registró</dt>
            <dd className="font-semibold">{firmante}</dd>
          </div>
        </dl>

        {paso === "revisar" ? (
          <>
            <div className="flex flex-col gap-2">
              <p className="text-subheadline-strong text-fg-secondary">Qué hizo</p>
              <p className="text-body whitespace-pre-line">{accion.descripcion}</p>
            </div>
            {accion.evidencias.length > 0 ? (
              <ul className="grid grid-cols-3 gap-2">
                {accion.evidencias.map((f) => (
                  <li key={f.id}>
                    <a href={f.urlLectura} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-md bg-sunken">
                      <img src={f.urlLectura} alt="Foto de la acción correctiva" className="size-full object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="flex flex-col gap-2.5">
              <Boton
                completo
                onClick={() => {
                  setDecision("APROBADO");
                  setPaso("pin");
                }}
              >
                Dar visto bueno
              </Boton>
              <Boton
                estilo="gris"
                completo
                onClick={() => {
                  setDecision("OBSERVADO");
                  setPaso("comentar");
                }}
              >
                Pedir otra acción
              </Boton>
            </div>
            <p className="flex items-center justify-center gap-1.5 text-footnote text-fg-secondary">
              <Icono nombre="lock" tamano={14} />
              Tu visto bueno se firma con tu PIN
            </p>
          </>
        ) : paso === "comentar" ? (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="px-1 text-subheadline-strong">Qué falta hacer (obligatorio)</span>
              <textarea
                value={comentario}
                onChange={(e) => setComentario(e.target.value)}
                rows={3}
                autoFocus
                placeholder="Ej. Vuelve a medir a las 15:00 y si sigue sobre 5 °C, llama al técnico."
                className="w-full resize-none rounded-md border border-line-strong bg-surface p-3.5 text-body outline-none focus:border-brand"
              />
            </label>
            <div className="flex flex-col gap-2.5">
              <Boton completo disabled={comentario.trim().length < 5} onClick={() => setPaso("pin")}>
                Continuar
              </Boton>
              <Boton estilo="simple" completo onClick={() => setPaso("revisar")}>
                Volver
              </Boton>
            </div>
          </>
        ) : (
          <>
            <p className="text-center text-subheadline">
              {decision === "APROBADO" ? "Firmas el visto bueno de esta acción correctiva." : "Firmas el pedido de otra acción correctiva."}
            </p>
            <TecladoPin key={intento} error={Boolean(error)} mensajeError={error ?? undefined} deshabilitado={enviando} onCompletar={firmar} />
            <Boton estilo="simple" completo onClick={() => setPaso(decision === "OBSERVADO" ? "comentar" : "revisar")}>
              Volver
            </Boton>
          </>
        )}
      </Hoja>
    </>
  );
}
