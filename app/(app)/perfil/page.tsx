import type { Metadata } from "next";
import { Suspense } from "react";
import { obtenerPerfilActual } from "@/features/equipo/api/consultas";
import { Perfil } from "@/features/equipo/ui/perfil";
import { BarraNavegacion } from "@/shared/ui";

export const metadata: Metadata = { title: "Perfil" };

export default function Pagina() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col">
      <div className="lg:hidden">
        <BarraNavegacion atras={{ href: "/hoy", etiqueta: "Hoy" }} />
      </div>
      <Suspense fallback={<Esqueleto />}>
        <Contenido />
      </Suspense>
    </div>
  );
}

async function Contenido() {
  const perfil = await obtenerPerfilActual();
  return <Perfil perfil={perfil} />;
}

function Esqueleto() {
  return (
    <div className="flex flex-col items-center gap-6 px-4 pt-2 lg:px-0" aria-busy>
      <div className="size-20 animate-pulse rounded-full bg-sunken" />
      <div className="h-6 w-40 animate-pulse rounded-sm bg-sunken" />
      <div className="h-[104px] w-full animate-pulse rounded-lg bg-surface" />
      <div className="h-[52px] w-full animate-pulse rounded-lg bg-surface" />
    </div>
  );
}
