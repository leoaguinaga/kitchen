import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { verificarRegistroPublico } from "@/features/registros";
import { Aviso, Icono, Lista, cn } from "@/shared/ui";
import { FormularioCodigo } from "../formulario-codigo";

export const metadata: Metadata = { title: "Verificación de registro", robots: { index: false, follow: false } };

const fmtFecha = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Lima" });
const fmtHora = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "America/Lima" });

/**
 * E1-30. Página pública (sin sesión) a la que lleva el QR de cada fila del expediente.
 * Muestra solo lo necesario para probar que el registro existe y no cambió: empresa, formulario, quién firmó,
 * la hora del servidor y la huella SHA-256. No muestra valores medidos ni fotos.
 */
export default function VerificarCodigo({ params }: PageProps<"/verificar/[codigo]">) {
  return (
    <main className="flex min-h-dvh flex-col items-center px-4 pt-[max(env(safe-area-inset-top),24px)] pb-[max(env(safe-area-inset-bottom),24px)] lg:justify-center">
      <div className="flex w-full max-w-[480px] flex-col gap-5">
        <Link href="/verificar" className="flex items-center gap-2 self-center text-subheadline-strong text-fg-secondary">
          <span className="flex size-8 items-center justify-center rounded-[9px] bg-brand text-on-brand">
            <Icono nombre="shield-check" tamano={18} />
          </span>
          Kitchen · Verificación
        </Link>
        <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-surface" />}>
          <Resultado params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function Resultado({ params }: Pick<PageProps<"/verificar/[codigo]">, "params">) {
  const { codigo: crudo } = await params;
  const codigo = decodeURIComponent(crudo).trim().toUpperCase();
  const r = codigo.length >= 4 ? await verificarRegistroPublico(codigo) : null;

  if (!r) {
    return (
      <div className="flex flex-col gap-5 rounded-xl bg-surface p-6 text-center lg:p-8">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-danger-soft text-danger">
          <Icono nombre="x" tamano={28} />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-title-2">No encontramos este código</h1>
          <p className="text-subheadline text-fg-secondary">
            Revisa que esté escrito igual que en el expediente: <span className="font-mono text-fg">{codigo}</span>. Si coincide y aun así no aparece, el
            documento no fue emitido por Kitchen.
          </p>
        </div>
        <FormularioCodigo valor={codigo} />
      </div>
    );
  }

  const reemplazado = r.estado === "REEMPLAZADO";
  const ok = r.valido && !reemplazado;

  return (
    <>
      <div className="flex flex-col items-center gap-3 rounded-xl bg-surface p-6 text-center lg:p-8">
        <span className={cn("flex size-14 items-center justify-center rounded-full", ok ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn")}>
          <Icono nombre={ok ? "shield-check" : "alert"} tamano={30} />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-title-2">{!r.valido ? "Registro sin firma válida" : reemplazado ? "Registro corregido" : "Registro auténtico"}</h1>
          <p className="text-subheadline text-fg-secondary">
            {!r.valido
              ? "El registro existe, pero no tiene una firma registrada. No lo tome como evidencia."
              : reemplazado
                ? "Esta versión fue firmada, pero luego se corrigió. La versión vigente es otra."
                : `Firmado en Kitchen por ${r.empresaNombre.replace(/\.$/, "")}. No se modificó desde su firma.`}
          </p>
        </div>
        <p className="rounded-full bg-sunken px-3 py-1 font-mono text-footnote tracking-wide">{r.codigoVerificacion}</p>
      </div>

      {reemplazado && r.reemplazadoPorCodigo ? (
        <Aviso tono="alerta" icono="history" titulo="Hay una versión más reciente">
          Se corrigió con motivo registrado.{" "}
          <Link href={`/verificar/${encodeURIComponent(r.reemplazadoPorCodigo)}`} className="text-brand underline-offset-2 hover:underline">
            Ver la versión vigente ({r.reemplazadoPorCodigo})
          </Link>
        </Aviso>
      ) : null}

      <Lista>
        <dl className="divide-y divide-line px-4">
          <Fila etiqueta="Empresa" valor={r.empresaRuc ? `${r.empresaNombre} · RUC ${r.empresaRuc}` : r.empresaDocumento ? `${r.empresaNombre} · Documento ${r.empresaDocumento}` : r.empresaNombre} />
          <Fila etiqueta="Formulario" valor={`${r.plantillaCodigo} · ${r.plantillaNombre}`} />
          {r.plantillaNorma ? <Fila etiqueta="Norma" valor={r.plantillaNorma} /> : null}
          <Fila etiqueta="Versión" valor={r.version > 1 ? `v${r.version} (corrección)` : "v1 (original)"} />
          <Fila etiqueta="Resultado" valor={r.fueraDeRango ? "Fuera de rango, con acción correctiva" : "Dentro de lo esperado"} />
          <Fila etiqueta="Firmó" valor={r.firmanteNombre} />
          <Fila etiqueta="Fecha" valor={fmtFecha.format(new Date(r.firmadoEn))} />
          <Fila etiqueta="Hora del servidor" valor={`${fmtHora.format(new Date(r.firmadoEn))} (hora de Perú)`} />
        </dl>
      </Lista>

      {r.hash ? (
        <div className="flex flex-col gap-1.5 px-1">
          <p className="text-footnote text-fg-secondary">Huella SHA-256 de la firma</p>
          <p className="rounded-lg bg-surface p-3 font-mono text-caption leading-relaxed break-all text-fg-secondary">{r.hash}</p>
        </div>
      ) : null}

      <p className="flex items-start gap-1.5 px-1 text-footnote text-fg-tertiary">
        <Icono nombre="lock" tamano={13} className="mt-0.5 shrink-0" />
        La hora la pone el servidor al firmar, no el celular. Un registro firmado no se puede editar: corregirlo crea una nueva versión con su motivo.
      </p>
    </>
  );
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:gap-4">
      <dt className="shrink-0 text-subheadline text-fg-secondary sm:w-36">{etiqueta}</dt>
      <dd className="text-subheadline">{valor}</dd>
    </div>
  );
}
