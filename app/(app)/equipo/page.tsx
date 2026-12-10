import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSesion } from "@/shared/auth";
import { listarPersonas } from "@/features/equipo/api/consultas";
import { PanelEquipo } from "@/features/equipo/ui/panel-equipo";

export const metadata: Metadata = { title: "Equipo" };

export default function Pagina() {
  return (
    <Suspense fallback={<Esqueleto />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const sesion = await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const personas = await listarPersonas();
  return <PanelEquipo personas={personas} rolActual={sesion.rol} usuarioId={sesion.usuarioId} />;
}

function Esqueleto() {
  return (
    <div className="flex flex-col gap-4 px-4 lg:px-0" aria-busy>
      <div className="h-[61px] w-48 animate-pulse rounded-md bg-sunken" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="h-96 animate-pulse rounded-lg bg-surface" />
        <div className="h-96 animate-pulse rounded-lg bg-surface" />
      </div>
    </div>
  );
}
