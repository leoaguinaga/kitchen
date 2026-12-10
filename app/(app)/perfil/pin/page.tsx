import type { Metadata } from "next";
import { Suspense } from "react";
import { obtenerPerfilActual } from "@/features/equipo/api/consultas";
import { CambiarPin } from "@/features/equipo/ui/cambiar-pin";
import { BarraNavegacion } from "@/shared/ui";

export const metadata: Metadata = { title: "Cambiar PIN" };

export default function Pagina() {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-4">
      <BarraNavegacion atras={{ href: "/perfil", etiqueta: "Perfil" }} />
      <div className="px-4 lg:px-0">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-sunken" aria-busy />}>
          <Contenido />
        </Suspense>
      </div>
    </div>
  );
}

async function Contenido() {
  const perfil = await obtenerPerfilActual();
  return <CambiarPin tienePin={perfil.tienePin} />;
}
