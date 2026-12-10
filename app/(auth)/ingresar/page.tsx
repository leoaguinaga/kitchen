import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { obtenerSesion, RUTA_INICIO_APP } from "@/shared/auth";
import { Icono, Logo } from "@/shared/ui";
import { FormularioIngreso } from "./formulario";

export const metadata: Metadata = { title: "Ingresar" };

/** L1 (celular) y L2 (web). Sin registro público: las cuentas las crea la empresa. */
export default function Ingresar() {
  return (
    <main className="flex min-h-dvh flex-col px-4 pt-[max(env(safe-area-inset-top),16px)] pb-[max(env(safe-area-inset-bottom),16px)] lg:items-center lg:justify-center lg:gap-5">
      <Suspense>
        <SiYaHaySesion />
      </Suspense>

      <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center gap-6 lg:flex-none lg:rounded-xl lg:bg-surface lg:p-8 lg:shadow-[0_12px_40px_rgb(0_0_0/0.08)]">
        <div className="flex flex-col items-center gap-3 text-center">
          <Logo />
          <div className="flex flex-col gap-1">
            <h1 className="text-title-1">Kitchen</h1>
            <p className="text-subheadline text-fg-secondary">Registros de inocuidad, almacén y producción</p>
          </div>
        </div>
        <FormularioIngreso />
      </div>

      <p className="flex items-center justify-center gap-1.5 text-center text-footnote text-fg-tertiary">
        <Icono nombre="lock" tamano={13} />
        <span className="lg:hidden">Tu empresa crea tu usuario. No hay registro público.</span>
        <span className="hidden lg:inline">Acceso solo para usuarios creados por tu empresa</span>
      </p>
    </main>
  );
}

/** Si ya hay sesión, no tiene sentido mostrar el formulario. */
async function SiYaHaySesion() {
  const sesion = await obtenerSesion();
  if (sesion) redirect(RUTA_INICIO_APP);
  return null;
}
