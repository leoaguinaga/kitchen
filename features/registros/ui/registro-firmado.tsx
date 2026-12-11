"use client";

import { useRouter } from "next/navigation";
import { Aviso, BarraInferior, Boton, Icono } from "@/shared/ui";

const formatoFirma = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Lima",
});

function fechaFirma(iso: string): string {
  const partes = Object.fromEntries(formatoFirma.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${partes.day} ${String(partes.month).replace(".", "")} ${partes.year} · ${partes.hour}:${partes.minute}:${partes.second}`;
}

/** M9 · Registro firmado. Se ve al terminar de firmar y al volver a abrir una tarea ya hecha. */
export function RegistroFirmado({
  registroId,
  codigoVerificacion,
  firmadoEn,
  fueraDeRango,
  titulo,
  hora,
  firmante,
  fotos,
  extra,
  volver = { href: "/hoy", etiqueta: "Volver a Hoy" },
}: {
  registroId: string;
  codigoVerificacion: string;
  firmadoEn: string;
  fueraDeRango: boolean;
  titulo: string;
  hora: string | null;
  /** "Rosa Paredes · Operario". */
  firmante: string;
  /** Aviso adicional bajo el recibo (p. ej. el lote creado en almacén). */
  extra?: React.ReactNode;
  volver?: { href: string; etiqueta: string };
  fotos: number;
}) {
  const router = useRouter();
  return (
    <>
      <div className="flex flex-col items-center gap-6 px-4 pt-6 pb-44 text-center lg:px-0">
        <span className="flex size-[84px] items-center justify-center rounded-full bg-ok-soft text-ok animate-aparecer">
          <Icono nombre="check" tamano={40} />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="text-large-title">Registro firmado</h1>
          <p className="text-body text-fg-secondary text-balance">
            {titulo}
            {hora ? ` · ${hora}` : ""}
            <br />
            ya no se puede editar.
          </p>
        </div>
        <dl className="flex w-full flex-col gap-2.5 rounded-lg bg-surface p-4 text-left text-subheadline">
          <Dato nombre="Firmó" valor={firmante} />
          <Dato nombre="Hora del servidor" valor={fechaFirma(firmadoEn)} />
          <Dato nombre="Código de verificación" valor={codigoVerificacion} />
          <Dato nombre="Fotos" valor={fotos === 0 ? "Sin fotos" : `${fotos} ${fotos === 1 ? "adjunta" : "adjuntas"}`} />
        </dl>
        {fueraDeRango ? (
          <Aviso tono="info" titulo="Queda pendiente del visto bueno" className="w-full text-left">
            Lo que salió fuera de rango y tu acción correctiva aparecen en el resumen del supervisor y del dueño para su visto bueno.
          </Aviso>
        ) : null}
        {extra ? <div className="w-full text-left">{extra}</div> : null}
      </div>
      <BarraInferior>
        <Boton
          completo
          onClick={() => {
            router.replace(volver.href);
            router.refresh();
          }}
        >
          {volver.etiqueta}
        </Boton>
        <Boton href={`/registros/${registroId}`} estilo="simple" completo>
          Ver el registro
        </Boton>
      </BarraInferior>
    </>
  );
}

function Dato({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="min-w-0 text-fg-secondary">{nombre}</dt>
      <dd className="shrink-0 text-right font-semibold whitespace-nowrap tabular-nums">{valor}</dd>
    </div>
  );
}

