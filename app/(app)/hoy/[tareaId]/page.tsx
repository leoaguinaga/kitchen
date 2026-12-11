import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { requireSesion } from "@/shared/auth";
import { obtenerContextoFormularioTarea, obtenerDetalleRegistro } from "@/features/registros/api/consultas";
import { FormularioRegistro } from "@/features/registros/ui/formulario-registro";
import { RegistroFirmado } from "@/features/registros/ui/registro-firmado";
import { BarraNavegacion } from "@/shared/ui";
import { NOMBRE_ROL } from "../../navegacion";

export const metadata: Metadata = { title: "Registro" };

/** M2 / M12 / M13: llenar el registro de una tarea de Hoy. */
export default function Pagina({ params, searchParams }: PageProps<"/hoy/[tareaId]">) {
  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col">
      <Suspense fallback={<BarraNavegacion atras={{ href: "/hoy", etiqueta: "Hoy" }} />}>
        <Atras searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<Esqueleto />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

/** Si se llegó desde la vista de un formulario (?de=plantillaId), vuelve ahí; si no, a Hoy. */
async function Atras({ searchParams }: Pick<PageProps<"/hoy/[tareaId]">, "searchParams">) {
  const de = (await searchParams).de;
  const plantillaId = typeof de === "string" && /^[\w-]{1,64}$/.test(de) ? de : null;
  return <BarraNavegacion atras={plantillaId ? { href: `/hoy/formulario/${plantillaId}`, etiqueta: "Formulario" } : { href: "/hoy", etiqueta: "Hoy" }} />;
}

async function Contenido({ params }: { params: Promise<{ tareaId: string }> }) {
  const { tareaId } = await params;
  const [sesion, contexto] = await Promise.all([requireSesion(), obtenerContextoFormularioTarea({ tareaId })]);
  if (!contexto?.tarea) notFound();
  if (contexto.tarea.estado === "HECHA") {
    // M9: al firmar, la acción recarga esta ruta; la tarea ya está hecha y se muestra el comprobante.
    const registro = contexto.tarea.registroId ? await obtenerDetalleRegistro(contexto.tarea.registroId) : null;
    if (!registro) redirect("/hoy");
    const firma = registro.firmas.find((f) => f.tipo === "OPERARIO") ?? registro.firmas[0];
    return (
      <RegistroFirmado
        registroId={registro.id}
        codigoVerificacion={registro.codigoVerificacion}
        firmadoEn={registro.firmadoEn}
        fueraDeRango={registro.fueraDeRango}
        titulo={contexto.tarea.titulo}
        hora={contexto.tarea.horaProgramada}
        firmante={`${registro.firmanteNombre} · ${firma && firma.usuarioRol in NOMBRE_ROL ? NOMBRE_ROL[firma.usuarioRol as keyof typeof NOMBRE_ROL] : ""}`.replace(/ · $/, "")}
        fotos={registro.cantidadEvidencias}
      />
    );
  }
  return <FormularioRegistro contexto={contexto} firmante={{ nombre: sesion.nombre, rol: NOMBRE_ROL[sesion.rol] }} usuarioId={sesion.usuarioId} />;
}

function Esqueleto() {
  return (
    <div className="flex flex-col gap-4 px-4 lg:px-0" aria-busy>
      <div className="h-[41px] w-3/4 animate-pulse rounded-md bg-sunken" />
      <div className="h-[22px] w-40 animate-pulse rounded-full bg-sunken" />
      <div className="h-[118px] animate-pulse rounded-lg bg-surface" />
      <div className="h-[118px] animate-pulse rounded-lg bg-surface" />
    </div>
  );
}
