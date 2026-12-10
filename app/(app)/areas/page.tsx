import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSesion } from "@/shared/auth";
import { listarAreas, listarEquipos } from "@/features/equipo/api/consultas";
import { PanelAreas } from "@/features/equipo/ui/panel-areas";

export const metadata: Metadata = { title: "Áreas y equipos" };

export default function Pagina() {
  return (
    <Suspense fallback={<Esqueleto />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  await requireSesion({ roles: ["DUENO", "SUPERVISOR"] });
  const [areas, equipos] = await Promise.all([listarAreas(), listarEquipos()]);
  return <PanelAreas areas={areas} equipos={equipos} />;
}

function Esqueleto() {
  return (
    <div className="flex flex-col gap-4 px-4 lg:px-0" aria-busy>
      <div className="h-[61px] w-64 animate-pulse rounded-md bg-sunken" />
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="h-64 animate-pulse rounded-lg bg-surface" />
        <div className="h-96 animate-pulse rounded-lg bg-surface" />
      </div>
    </div>
  );
}
