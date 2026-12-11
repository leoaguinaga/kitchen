import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { listarEquipos, listarPersonas } from "@/features/equipo/api/consultas";
import { obtenerDetalleRegistro } from "@/features/registros/api/consultas";
import { DetalleRegistro, numero } from "@/features/registros/ui/detalle-registro";
import { hora, nombreCorto } from "@/features/registros/ui/formato";
import { BotonVistoBueno } from "@/features/registros/ui/visto-bueno";
import { requireSesion } from "@/shared/auth";
import { BarraInferior, BarraNavegacion, Boton, Icono } from "@/shared/ui";

export const metadata: Metadata = { title: "Registro" };

/** M15 (celular) y W8 (web): detalle de un registro firmado. */
export default function Pagina({ params }: PageProps<"/registros/[id]">) {
  return (
    <div className="flex flex-col">
      <div className="lg:hidden">
        <BarraNavegacion atras={{ href: "/registros", etiqueta: "Registros" }} />
      </div>
      <Suspense fallback={<Esqueleto />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesion = await requireSesion();
  const registro = await obtenerDetalleRegistro(id);
  if (!registro) notFound();
  const gestiona = sesion.rol !== "OPERARIO";
  const [anterior, equipos, personas] = await Promise.all([
    registro.reemplazaAId ? obtenerDetalleRegistro(registro.reemplazaAId) : Promise.resolve(null),
    listarEquipos(),
    gestiona ? listarPersonas() : Promise.resolve([]),
  ]);

  const vigente = registro.estado === "FIRMADO";
  const ac = registro.accionCorrectiva;
  const revisar = vigente && gestiona && ac?.estadoVistoBueno === "PENDIENTE";
  const resumenFuera = fueraDeRango(registro.valores, equipos);
  const firmante = `${nombreCorto(registro.firmanteNombre)} · ${hora(registro.firmadoEn)}`;

  const vistoBueno = revisar ? (
    <BotonVistoBueno registroId={registro.id} accion={ac} resumen={resumenFuera.length ? resumenFuera : [{ texto: "Registro fuera de rango", valor: null }]} firmante={firmante} />
  ) : null;

  return (
    <>
      <div className={vigente ? "pb-40 lg:pb-0" : ""}>
        <DetalleRegistro
          registro={registro}
          anterior={anterior}
          equipos={equipos}
          personas={new Map(personas.map((p) => [p.id, p.nombre]))}
          acciones={
            vigente ? (
              <>
                {revisar ? <BotonVistoBueno registroId={registro.id} accion={ac} resumen={resumenFuera} firmante={firmante} className="w-auto" estilo="tintado" /> : null}
                <Boton href={`/registros/${registro.id}/corregir`} estilo="gris" tamano="mediano" icono="pencil">
                  Corregir
                </Boton>
              </>
            ) : null
          }
        />
      </div>
      {vigente ? (
        <BarraInferior className="lg:hidden">
          <p className="flex items-center justify-center gap-1.5 text-footnote text-fg-secondary">
            <Icono nombre="lock" tamano={14} />
            Lo firmado no se edita: corregir crea la versión {registro.version + 1}
          </p>
          {vistoBueno}
          <Boton href={`/registros/${registro.id}/corregir`} estilo={revisar ? "simple" : "gris"} completo>
            Corregir registro
          </Boton>
        </BarraInferior>
      ) : null}
    </>
  );
}

/** Equipos con temperatura fuera de rango, para el resumen de la hoja de visto bueno. */
function fueraDeRango(valores: Record<string, unknown>, equipos: readonly { id: string; nombre: string; tMin: number; tMax: number }[]) {
  const por = valores.porEquipo as Record<string, Record<string, unknown>> | undefined;
  if (!por) return [];
  return Object.entries(por).flatMap(([id, v]) => {
    const eq = equipos.find((e) => e.id === id);
    const t = v.temperatura_c;
    if (!eq || typeof t !== "number" || (t >= eq.tMin && t <= eq.tMax)) return [];
    return [{ texto: eq.nombre, valor: `${numero(t)} °C` }];
  });
}

function Esqueleto() {
  return (
    <div className="flex animate-pulse flex-col gap-4 px-4 lg:px-0" aria-busy>
      <div className="h-10 w-3/4 rounded-md bg-sunken" />
      <div className="h-6 w-60 rounded-full bg-sunken" />
      <div className="h-48 rounded-lg bg-surface" />
      <div className="h-40 rounded-lg bg-surface" />
    </div>
  );
}
