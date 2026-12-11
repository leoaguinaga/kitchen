import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/shared/ui";
import { FormularioCodigo } from "./formulario-codigo";

export const metadata: Metadata = { title: "Verificar un registro" };

/**
 * Entrada pública para quien recibe un expediente en papel (inspector de DIGESA, auditor, cliente):
 * escribe el código que trae cada fila y llega al registro. Formulario GET sin JavaScript.
 */
export default function Verificar({ searchParams }: PageProps<"/verificar">) {
  return (
    <main className="flex min-h-dvh flex-col px-4 pt-[max(env(safe-area-inset-top),16px)] pb-[max(env(safe-area-inset-bottom),16px)] lg:items-center lg:justify-center">
      <Suspense>
        <IrAlCodigo searchParams={searchParams} />
      </Suspense>
      <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center gap-6 lg:flex-none lg:rounded-xl lg:bg-surface lg:p-8 lg:shadow-[0_12px_40px_rgb(0_0_0/0.08)]">
        <div className="flex flex-col items-center gap-3 text-center">
          <Logo />
          <div className="flex flex-col gap-1">
            <h1 className="text-title-1">Verificar un registro</h1>
            <p className="text-subheadline text-fg-secondary">
              Escribe el código que aparece junto al QR del expediente. Verás el registro original, la hora del servidor y la huella de la firma.
            </p>
          </div>
        </div>
        <FormularioCodigo />
      </div>
    </main>
  );
}

async function IrAlCodigo({ searchParams }: Pick<PageProps<"/verificar">, "searchParams">) {
  const { codigo } = await searchParams;
  const limpio = typeof codigo === "string" ? codigo.trim() : "";
  if (limpio) redirect(`/verificar/${encodeURIComponent(limpio)}`);
  return null;
}
