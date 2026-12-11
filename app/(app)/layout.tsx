import { Suspense } from "react";
import { requireSesion } from "@/shared/auth";
import { BarraLateral, BarraPestanas } from "@/shared/ui";
import { NOMBRE_ROL, RUTAS, pestanasPara, seccionesPara } from "./navegacion";

/**
 * Armazón de la app con sesión.
 * Celular y tableta (< 1024 px): contenido a todo el ancho y barra de pestañas flotante abajo.
 * Computadora (≥ 1024 px): barra lateral de 248 px y contenido con el margen de Figma (22/28/24/28).
 */
export default function LayoutApp({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-1 lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <Suspense fallback={<div className="hidden bg-sunken lg:block" />}>
        <Navegacion />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col pt-[max(env(safe-area-inset-top),12px)] pb-[calc(max(env(safe-area-inset-bottom),12px)+92px)] lg:px-7 lg:pt-[22px] lg:pb-6">
        {children}
      </div>
    </div>
  );
}

async function Navegacion() {
  const sesion = await requireSesion();
  return (
    <>
      <BarraLateral
        className="hidden lg:block"
        secciones={seccionesPara(sesion.rol)}
        empresa={sesion.empresaNombre}
        usuario={{ nombre: sesion.nombre, rol: NOMBRE_ROL[sesion.rol], href: RUTAS.perfil }}
      />
      <BarraPestanas className="lg:hidden" items={pestanasPara(sesion.rol)} ocultarEn={["/hoy/", "/perfil/", "/registros/", "/almacen/", "/recetas/"]} />
    </>
  );
}
