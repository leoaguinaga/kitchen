import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  Avatar, BarraNavegacion, Boton, BotonIcono, CeldaTarea, EtiquetaEstado, Indicador, Lista, Medicion,
  Progreso, SeccionLista, TituloGrande, type EstiloBoton, type Tono,
} from "@/shared/ui";
import { DemoFirma, DemoNavegacion, DemoVerificacion } from "./demo";

export const metadata: Metadata = { title: "Componentes" };

// Muestra de shared/ui para compararla con Figma (página "Sistema"). Solo existe en desarrollo.

const estilos: EstiloBoton[] = ["relleno", "tintado", "gris", "destructivo", "simple"];
const tonos: Array<[Tono, string]> = [
  ["ok", "Cumple"], ["pendiente", "Pendiente"], ["alerta", "Vencido"], ["neutral", "18:00"], ["info", "Info"], ["marca", "POES-03 · versión 2"],
];

export default function Componentes() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex w-full max-w-[430px] flex-col gap-8 pb-40">
      <BarraNavegacion atras={{ href: "/dev/tokens", etiqueta: "Tokens" }} accion={<BotonIcono icono="more" etiqueta="Más opciones" />} />
      <TituloGrande antetitulo="Martes 8 de diciembre" titulo="Componentes" accesorio={<Avatar nombre="Rosa Paredes" />} />

      <div className="flex flex-col gap-8 px-4">
        <Bloque titulo="Botón · Grande">
          <div className="flex flex-wrap gap-2">
            {estilos.map((e) => (
              <Boton key={e} estilo={e}>Firmar registro</Boton>
            ))}
            <Boton disabled>Deshabilitado</Boton>
          </div>
        </Bloque>

        <Bloque titulo="Botón · Mediano">
          <div className="flex flex-wrap gap-2">
            {estilos.map((e) => (
              <Boton key={e} estilo={e} tamano="mediano">Firmar registro</Boton>
            ))}
            <Boton tamano="mediano" estilo="tintado" icono="plus">Agregar</Boton>
          </div>
        </Bloque>

        <Bloque titulo="Etiqueta de estado">
          <div className="flex flex-wrap gap-2">
            {tonos.map(([t, texto]) => (
              <EtiquetaEstado key={t} tono={t}>{texto}</EtiquetaEstado>
            ))}
          </div>
        </Bloque>

        <div className="flex flex-col gap-2 rounded-lg bg-surface p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-headline">Registros de hoy</span>
            <span className="text-subheadline text-fg-secondary"><b className="text-title-2 text-fg tabular-nums">7</b> de 12</span>
          </div>
          <Progreso valor={7} max={12} etiqueta="Registros de hoy" />
        </div>

        <SeccionLista id="atrasado" titulo="Atrasado" accesorio={1}>
          <Lista>
            <CeldaTarea icono="truck" titulo="Recepción de materia prima" subtitulo="Harina · Molino Andino" estado={{ tono: "alerta", texto: "Vencido" }} href="#" />
          </Lista>
        </SeccionLista>

        <SeccionLista id="ahora" titulo="Ahora" accesorio={2}>
          <Lista>
            <CeldaTarea icono="thermometer" titulo="Temperatura de cámaras" subtitulo="13:00 · 3 equipos" estado={{ tono: "pendiente", texto: "Pendiente" }} href="#" />
            <CeldaTarea icono="flame" titulo="Cocción · Bizcocho" subtitulo="Punto crítico · al salir del horno" estado={{ tono: "pendiente", texto: "Pendiente" }} href="#" />
            <CeldaTarea icono="sparkles" titulo="Limpieza y desinfección" subtitulo="18:00 · Área de producción" estado={{ tono: "neutral", texto: "18:00" }} href="#" />
          </Lista>
        </SeccionLista>

        <Bloque titulo="Medición">
          <div className="flex flex-col gap-3">
            <Medicion etiqueta="Cámara 1 · Cremas y rellenos" valor="3,2" unidad="°C" ayuda="Dentro del rango 0 – 5 °C" />
            <Medicion etiqueta="Cámara 2 · Frutas y lácteos" valor="7,8" unidad="°C" ayuda="Fuera del rango 0 – 5 °C" fueraDeRango />
          </div>
        </Bloque>

        <Bloque titulo="Celda/Verificación">
          <DemoVerificacion />
        </Bloque>

        <Bloque titulo="Indicador">
          <div className="grid grid-cols-2 gap-3">
            <Indicador etiqueta="Cumplimiento hoy" valor="86%" detalle="18 de 21 tareas" />
            <Indicador etiqueta="Fuera de rango" valor="2" detalle="1 sin visto bueno" />
          </div>
        </Bloque>

        <Bloque titulo="Barra lateral (web)">
          <DemoNavegacion />
        </Bloque>
      </div>

      <DemoFirma />
    </main>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="px-1 text-footnote uppercase text-fg-secondary">{titulo}</h2>
      {children}
    </section>
  );
}
