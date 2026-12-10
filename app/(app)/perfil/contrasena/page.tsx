import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSesion } from "@/shared/auth";
import { CambiarContrasena } from "@/features/equipo/ui/cambiar-contrasena";
import { BarraNavegacion } from "@/shared/ui";

export const metadata: Metadata = { title: "Cambiar contraseña" };

export default function Pagina() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-2">
      <BarraNavegacion atras={{ href: "/perfil", etiqueta: "Perfil" }} />
      <div className="flex flex-col gap-5 px-4 lg:px-0">
        <h1 className="text-large-title">Cambiar contraseña</h1>
        <Suspense fallback={<div className="h-80 animate-pulse rounded-lg bg-sunken" aria-busy />}>
          <Contenido />
        </Suspense>
      </div>
    </div>
  );
}

async function Contenido() {
  const sesion = await requireSesion();
  return <CambiarContrasena dni={sesion.dni} />;
}
