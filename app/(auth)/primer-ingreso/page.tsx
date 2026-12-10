import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { obtenerPerfilActual } from "@/features/equipo/api/consultas";
import { RUTA_INICIO_APP } from "@/shared/auth/rutas";
import { Asistente } from "./asistente";

export const metadata: Metadata = { title: "Primer ingreso" };

/** M6–M8: contraseña nueva, PIN de firma y consentimiento (Ley 29733). */
export default function PrimerIngreso() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <Suspense>
        <Contenido />
      </Suspense>
    </main>
  );
}

async function Contenido() {
  const perfil = await obtenerPerfilActual();
  if (!perfil.primerIngresoPendiente) redirect(RUTA_INICIO_APP);
  return <Asistente nombre={perfil.nombre.split(/\s+/)[0] ?? perfil.nombre} empresa={perfil.empresaNombre} dni={perfil.dni} tienePin={perfil.tienePin} />;
}
