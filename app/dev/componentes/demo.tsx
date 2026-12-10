"use client";

import { useState } from "react";
import { BarraInferior, BarraPestanas, Boton, CeldaVerificacion, Hoja, Icono, ItemBarraLateral, Lista, TecladoPin } from "@/shared/ui";

export function DemoVerificacion() {
  const [v, setV] = useState<"si" | "no" | null>("si");
  return (
    <Lista>
      <CeldaVerificacion name="mesas" item="Mesas de trabajo limpias y desinfectadas" valor={v} onCambio={setV} />
      <CeldaVerificacion name="pisos" item="Pisos sin restos de harina" valorInicial="no" />
      <CeldaVerificacion name="tachos" item="Tachos con tapa y bolsa" />
    </Lista>
  );
}

export function DemoNavegacion() {
  return (
    <div className="flex w-[220px] flex-col gap-0.5 rounded-lg bg-surface p-2">
      <ItemBarraLateral href="/dev/componentes" etiqueta="Componentes" icono="clipboard" />
      <ItemBarraLateral href="/dev/tokens" etiqueta="Tokens" icono="sliders" />
    </div>
  );
}

export function DemoFirma() {
  const [abierta, setAbierta] = useState(false);
  const [intento, setIntento] = useState(0);
  const [error, setError] = useState(false);

  return (
    <>
      <BarraInferior className="bottom-[calc(max(env(safe-area-inset-bottom),12px)+80px)] border-t-0 bg-transparent backdrop-blur-none">
        <p className="flex items-center justify-center gap-1.5 text-footnote text-fg-secondary">
          <Icono nombre="pen" tamano={14} /> Firmarás como Rosa Paredes · Operaria
        </p>
        <Boton completo onClick={() => setAbierta(true)}>Firmar y enviar</Boton>
      </BarraInferior>

      <BarraPestanas
        items={[
          { href: "/dev/componentes", etiqueta: "Hoy", icono: "home" },
          { href: "/dev/registros", etiqueta: "Registros", icono: "clipboard" },
          { href: "/dev/almacen", etiqueta: "Almacén", icono: "package" },
          { href: "/dev/recetas", etiqueta: "Recetas", icono: "book" },
        ]}
      />

      <Hoja abierta={abierta} onCerrar={() => setAbierta(false)} titulo="Firma electrónica">
        <p className="text-center text-footnote text-fg-tertiary">Demo: el PIN correcto es 1234.</p>
        <TecladoPin
          key={intento}
          error={error}
          onCompletar={(pin) => {
            if (pin === "1234") {
              setAbierta(false);
              setError(false);
              setIntento((n) => n + 1);
            } else {
              setError(true);
              setTimeout(() => setIntento((n) => n + 1), 700);
            }
          }}
        />
        <p className="flex gap-2 text-footnote text-fg-tertiary">
          <Icono nombre="lock" tamano={14} className="mt-0.5 shrink-0" />
          Al firmar, el registro queda sellado con fecha, hora y huella SHA-256 y ya no se puede editar. Firma electrónica según Ley 27269.
        </p>
      </Hoja>
    </>
  );
}
